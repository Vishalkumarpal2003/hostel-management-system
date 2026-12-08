const bcrypt = require('bcryptjs');

let idCounter = 1;
const generateId = () => {
  const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const counter = (idCounter++).toString(16).padStart(16, '0');
  return timestamp + counter;
};

const createDuplicateError = (field, value) => {
  const err = new Error(`Duplicate value entered for ${field}`);
  err.code = 11000;
  err.keyPattern = { [field]: 1 };
  err.keyValue = { [field]: value };
  return err;
};

const matchesCondition = (recordVal, condition) => {
  if (condition === undefined || condition === null) {
    return recordVal === condition;
  }
  if (typeof condition === 'object' && condition !== null) {
    if (condition instanceof RegExp) {
      return condition.test(String(recordVal || ''));
    }
    if (condition.$in && Array.isArray(condition.$in)) {
      return condition.$in.map(String).includes(String(recordVal));
    }
    if (condition.$regex) {
      const reg = new RegExp(condition.$regex, condition.$options || '');
      return reg.test(String(recordVal || ''));
    }
    let matches = true;
    if (condition.$gte !== undefined) matches = matches && Number(recordVal) >= Number(condition.$gte);
    if (condition.$lte !== undefined) matches = matches && Number(recordVal) <= Number(condition.$lte);
    if (condition.$gt !== undefined) matches = matches && Number(recordVal) > Number(condition.$gt);
    if (condition.$lt !== undefined) matches = matches && Number(recordVal) < Number(condition.$lt);
    if (condition.$ne !== undefined) matches = matches && String(recordVal) !== String(condition.$ne);
    return matches;
  }
  return String(recordVal) === String(condition);
};

const matchesFilter = (record, filter = {}) => {
  if (!filter || Object.keys(filter).length === 0) return true;

  if (filter.$or && Array.isArray(filter.$or)) {
    const orMatches = filter.$or.some((sub) => matchesFilter(record, sub));
    if (!orMatches) return false;
  }

  for (const key of Object.keys(filter)) {
    if (key === '$or') continue;
    if (!matchesCondition(record[key], filter[key])) {
      return false;
    }
  }
  return true;
};

class MemoryCollection {
  constructor(name, isAdmin = false) {
    this.name = name;
    this.isAdmin = isAdmin;
    this.records = [];
  }

  _wrapDocument(doc) {
    if (!doc) return null;
    const self = this;

    const wrapped = { ...doc };
    wrapped._id = doc._id;
    wrapped.toObject = function () {
      const obj = { ...this };
      delete obj.toObject;
      delete obj.save;
      delete obj.matchPassword;
      delete obj.deleteOne;
      return obj;
    };

    if (self.isAdmin) {
      wrapped.matchPassword = async function (enteredPassword) {
        return await bcrypt.compare(enteredPassword, this.password);
      };
    }

    wrapped.save = async function () {
      const index = self.records.findIndex((r) => String(r._id) === String(this._id));
      if (self.isAdmin && this.password && !this.password.startsWith('$2')) {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
      }
      if (this.email) {
        this.email = String(this.email).trim().toLowerCase();
      }
      if (this.studentId) {
        this.studentId = String(this.studentId).trim().toUpperCase();
      }
      if (this.roomNumber) {
        this.roomNumber = String(this.roomNumber).trim().toUpperCase();
      }
      self._enforceUnique(this, this._id);
      this.updatedAt = new Date();
      const plain = this.toObject();
      if (index !== -1) {
        self.records[index] = plain;
      } else {
        self.records.push(plain);
      }
      return this;
    };

    wrapped.deleteOne = async function () {
      const before = self.records.length;
      self.records = self.records.filter((r) => String(r._id) !== String(this._id));
      return { deletedCount: before - self.records.length };
    };

    return wrapped;
  }

  _enforceUnique(doc, excludeId = null) {
    const others = excludeId
      ? this.records.filter((r) => String(r._id) !== String(excludeId))
      : this.records;

    if (this.isAdmin && doc.email) {
      if (others.some((r) => r.email === doc.email)) {
        throw createDuplicateError('email', doc.email);
      }
    }

    if (this.name === 'students') {
      if (doc.studentId && others.some((r) => r.studentId === doc.studentId)) {
        throw createDuplicateError('studentId', doc.studentId);
      }
      if (doc.email && others.some((r) => r.email === doc.email)) {
        throw createDuplicateError('email', doc.email);
      }
    }

    if (this.name === 'rooms' && doc.roomNumber) {
      if (others.some((r) => r.roomNumber === doc.roomNumber)) {
        throw createDuplicateError('roomNumber', doc.roomNumber);
      }
    }

    if (this.name === 'fees' && doc.student && doc.month) {
      const stuId = String(doc.student._id || doc.student);
      if (others.some((r) => String(r.student?._id || r.student) === stuId && r.month === doc.month)) {
        throw createDuplicateError('month', doc.month);
      }
    }
  }

  async create(data) {
    const now = new Date();
    const doc = {
      _id: generateId(),
      ...data,
      createdAt: now,
      updatedAt: now,
    };

    if (doc.email) doc.email = String(doc.email).trim().toLowerCase();
    if (doc.studentId) doc.studentId = String(doc.studentId).trim().toUpperCase();
    if (doc.roomNumber) doc.roomNumber = String(doc.roomNumber).trim().toUpperCase();

    this._enforceUnique(doc);

    if (this.isAdmin && doc.password) {
      const salt = await bcrypt.genSalt(10);
      doc.password = await bcrypt.hash(doc.password, salt);
    }

    if (this.name === 'rooms') {
      doc.occupiedCount = doc.occupiedCount ?? 0;
      doc.status = doc.occupiedCount >= doc.capacity ? 'Occupied' : 'Available';
    }

    if (this.name === 'fees') {
      if (!doc.transactionId && doc.status === 'Paid') {
        doc.transactionId = 'TXN-' + Math.random().toString(36).substring(2, 10).toUpperCase();
      }
    }

    this.records.push(doc);
    return this._wrapDocument(doc);
  }

  async countDocuments(filter = {}) {
    return this.records.filter((r) => matchesFilter(r, filter)).length;
  }

  async deleteMany(filter = {}) {
    if (!filter || Object.keys(filter).length === 0) {
      const deletedCount = this.records.length;
      this.records = [];
      return { deletedCount };
    }
    const before = this.records.length;
    this.records = this.records.filter((r) => !matchesFilter(r, filter));
    return { deletedCount: before - this.records.length };
  }

  find(filter = {}) {
    const matched = this.records.filter((r) => matchesFilter(r, filter));
    return new MemoryQuery(matched.map((r) => this._wrapDocument(r)), this);
  }

  findOne(filter = {}) {
    const doc = this.records.find((r) => matchesFilter(r, filter));
    return new MemoryQuery(doc ? this._wrapDocument(doc) : null, this, true);
  }

  findById(id) {
    if (!id) return new MemoryQuery(null, this, true);
    return this.findOne({ _id: String(id) });
  }

  async findByIdAndDelete(id) {
    const index = this.records.findIndex((r) => String(r._id) === String(id));
    if (index === -1) return null;
    const [removed] = this.records.splice(index, 1);
    return this._wrapDocument(removed);
  }
}

class MemoryQuery {
  constructor(result, collection, isSingle = false) {
    this._result = result;
    this._collection = collection;
    this._isSingle = isSingle;
  }

  select(fields) {
    if (!fields || fields.includes('+')) return this;
    const isExclusion = fields.startsWith('-');
    const fieldNames = fields.replace(/[-+]/g, '').split(' ').filter(Boolean);

    const applySelect = (item) => {
      if (!item) return item;
      const copy = { ...item };
      if (isExclusion) {
        fieldNames.forEach((f) => delete copy[f]);
      } else {
        const allowed = { _id: copy._id };
        fieldNames.forEach((f) => {
          if (copy[f] !== undefined) allowed[f] = copy[f];
        });
        if (typeof item.toObject === 'function') allowed.toObject = item.toObject;
        return allowed;
      }
      return copy;
    };

    if (this._isSingle) {
      this._result = applySelect(this._result);
    } else if (Array.isArray(this._result)) {
      this._result = this._result.map(applySelect);
    }
    return this;
  }

  sort(sortObj) {
    if (this._isSingle || !Array.isArray(this._result) || !sortObj) return this;
    const entries = Object.entries(sortObj);
    if (entries.length > 0) {
      this._result.sort((a, b) => {
        for (const [field, direction] of entries) {
          const valA = a[field] ?? '';
          const valB = b[field] ?? '';
          if (valA === valB) continue;
          if (direction === -1) return valA < valB ? 1 : -1;
          return valA > valB ? 1 : -1;
        }
        return 0;
      });
    }
    return this;
  }

  limit(num) {
    if (Array.isArray(this._result) && typeof num === 'number') {
      this._result = this._result.slice(0, num);
    }
    return this;
  }

  skip(num) {
    if (Array.isArray(this._result) && typeof num === 'number') {
      this._result = this._result.slice(num);
    }
    return this;
  }

  lean() {
    return this;
  }

  populate(field, selectFields) {
    const memoryStore = getMemoryStore();

    const doPopulate = (doc) => {
      if (!doc || !doc[field]) return doc;
      const foreignId = String(doc[field]._id || doc[field]);

      let foreignDoc = null;
      if (field === 'assignedRoom' || field === 'room') {
        foreignDoc = memoryStore.Room.records.find((r) => String(r._id) === foreignId);
      } else if (field === 'student') {
        foreignDoc = memoryStore.Student.records.find((s) => String(s._id) === foreignId);
      }

      if (foreignDoc) {
        let pop = { ...foreignDoc };
        if (selectFields) {
          const allowedFields = selectFields.split(' ').filter(Boolean);
          const filtered = { _id: pop._id };
          allowedFields.forEach((f) => {
            if (pop[f] !== undefined) filtered[f] = pop[f];
          });
          pop = filtered;
        }
        doc[field] = pop;
      }
      return doc;
    };

    if (this._isSingle) {
      this._result = doPopulate(this._result);
    } else if (Array.isArray(this._result)) {
      this._result = this._result.map(doPopulate);
    }
    return this;
  }

  then(resolve, reject) {
    return Promise.resolve(this._result).then(resolve, reject);
  }

  catch(reject) {
    return Promise.resolve(this._result).catch(reject);
  }
}

let storeInstance = null;

const getMemoryStore = () => {
  if (!storeInstance) {
    storeInstance = {
      Admin: new MemoryCollection('admins', true),
      Room: new MemoryCollection('rooms'),
      Student: new MemoryCollection('students'),
      Fee: new MemoryCollection('fees'),
    };
  }
  return storeInstance;
};

module.exports = { getMemoryStore, matchesFilter };
