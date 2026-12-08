import { useEffect, useState, useCallback } from 'react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import api, { getErrorMessage } from '../services/api';

const EMPTY_FORM = {
  name: '',
  studentId: '',
  email: '',
  phone: '',
  course: '',
  address: '',
  assignedRoom: '',
};

const Students = () => {
  const [students, setStudents] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (query = '') => {
    try {
      setLoading(true);
      setError('');
      const [studentsRes, roomsRes] = await Promise.all([
        api.get('/students', { params: query ? { search: query } : {} }),
        api.get('/rooms'),
      ]);
      setStudents(studentsRes.data.data || []);
      setRooms(roomsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch student records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search, loadData]);

  const openAddModal = () => {
    setEditingStudent(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (student) => {
    setEditingStudent(student);
    setForm({
      name: student.name || '',
      studentId: student.studentId || '',
      email: student.email || '',
      phone: student.phone || '',
      course: student.course || '',
      address: student.address || '',
      assignedRoom: student.assignedRoom?._id || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      const payload = {
        ...form,
        assignedRoom: form.assignedRoom || null,
      };
      if (editingStudent) {
        await api.put(`/students/${editingStudent._id}`, payload);
        setFeedback(`Updated student ${form.name}.`);
      } else {
        await api.post('/students', payload);
        setFeedback(`Added student ${form.name}.`);
      }
      setModalOpen(false);
      await loadData(search.trim());
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save student record.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (student) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${student.name} (${student.studentId})?`
    );
    if (!confirmed) return;

    try {
      setError('');
      await api.delete(`/students/${student._id}`);
      setFeedback(`Deleted student ${student.name}.`);
      await loadData(search.trim());
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete student.'));
    }
  };

  return (
    <Layout
      title="Student Management"
      subtitle="Add, edit, search, and assign hostel students to rooms"
      actions={
        <button type="button" onClick={openAddModal} className="btn-primary">
          + Add Student
        </button>
      }
    >
      {feedback && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="card mb-6 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student name, ID, email, or course..."
              className="input-field pl-9"
            />
            <svg
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <p className="text-xs font-medium text-slate-500">
            Showing <span className="font-semibold text-slate-800">{students.length}</span> student(s)
          </p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Student</th>
                <th className="px-5 py-3.5 font-semibold">Student ID</th>
                <th className="px-5 py-3.5 font-semibold">Contact</th>
                <th className="px-5 py-3.5 font-semibold">Course</th>
                <th className="px-5 py-3.5 font-semibold">Assigned Room</th>
                <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                    No students match your search criteria.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{student.name}</p>
                      <p className="text-xs text-slate-500">{student.address}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-indigo-700">
                      {student.studentId}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs text-slate-800">{student.email}</p>
                      <p className="text-xs text-slate-500">{student.phone}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{student.course}</td>
                    <td className="px-5 py-3.5">
                      {student.assignedRoom ? (
                        <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                          {student.assignedRoom.roomNumber} ({student.assignedRoom.block})
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(student)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(student)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStudent ? 'Edit Student Record' : 'Add New Student'}
      >
        {formError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {formError}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Full Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Aarav Sharma"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Student ID *</label>
              <input
                type="text"
                required
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value.toUpperCase() })}
                placeholder="e.g., CS2024007"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="student@college.edu"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Phone Number *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Course *</label>
              <input
                type="text"
                required
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
                placeholder="B.Tech Computer Science"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Assigned Room</label>
              <select
                value={form.assignedRoom}
                onChange={(e) => setForm({ ...form, assignedRoom: e.target.value })}
                className="input-field"
              >
                <option value="">-- Unassigned --</option>
                {rooms.map((room) => {
                  const isCurrentRoom = editingStudent?.assignedRoom?._id === room._id;
                  const isFull = room.occupiedCount >= room.capacity && !isCurrentRoom;
                  return (
                    <option key={room._id} value={room._id} disabled={isFull}>
                      {room.roomNumber} ({room.block}) - {room.occupiedCount}/{room.capacity} beds
                      {isFull ? ' [Full]' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Address *</label>
            <textarea
              rows={2}
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Home city / residential address"
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingStudent ? 'Update Student' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};

export default Students;
