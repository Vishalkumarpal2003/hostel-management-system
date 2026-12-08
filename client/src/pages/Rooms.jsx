import { useEffect, useState, useCallback } from 'react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import api, { getErrorMessage } from '../services/api';

const EMPTY_ROOM_FORM = {
  roomNumber: '',
  block: 'Block A',
  floor: 1,
  type: 'Double',
  capacity: 2,
  monthlyFee: 5000,
};

const Rooms = () => {
  const [rooms, setRooms] = useState([]);
  const [students, setStudents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM_FORM);
  const [roomFormError, setRoomFormError] = useState('');
  const [savingRoom, setSavingRoom] = useState(false);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [targetRoom, setTargetRoom] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();

      const [roomsRes, studentsRes] = await Promise.all([
        api.get('/rooms', { params }),
        api.get('/students'),
      ]);
      setRooms(roomsRes.data.data || []);
      setStudents(studentsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch rooms.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openAddRoomModal = () => {
    setEditingRoom(null);
    setRoomForm(EMPTY_ROOM_FORM);
    setRoomFormError('');
    setRoomModalOpen(true);
  };

  const openEditRoomModal = (room) => {
    setEditingRoom(room);
    setRoomForm({
      roomNumber: room.roomNumber || '',
      block: room.block || 'Block A',
      floor: room.floor ?? 1,
      type: room.type || 'Double',
      capacity: room.capacity ?? 2,
      monthlyFee: room.monthlyFee ?? 5000,
    });
    setRoomFormError('');
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setRoomFormError('');
    setSavingRoom(true);
    try {
      const payload = {
        ...roomForm,
        floor: Number(roomForm.floor),
        capacity: Number(roomForm.capacity),
        monthlyFee: Number(roomForm.monthlyFee),
      };
      if (editingRoom) {
        await api.put(`/rooms/${editingRoom._id}`, payload);
        setFeedback(`Updated Room ${roomForm.roomNumber}.`);
      } else {
        await api.post('/rooms', payload);
        setFeedback(`Added Room ${roomForm.roomNumber}.`);
      }
      setRoomModalOpen(false);
      await loadData();
    } catch (err) {
      setRoomFormError(getErrorMessage(err, 'Failed to save room.'));
    } finally {
      setSavingRoom(false);
    }
  };

  const handleDeleteRoom = async (room) => {
    const confirmed = window.confirm(`Delete room ${room.roomNumber}?`);
    if (!confirmed) return;
    try {
      setError('');
      await api.delete(`/rooms/${room._id}`);
      setFeedback(`Deleted Room ${room.roomNumber}.`);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete room.'));
    }
  };

  const openAssignModal = (room) => {
    setTargetRoom(room);
    setSelectedStudentId('');
    setAssignError('');
    setAssignModalOpen(true);
  };

  const handleAssignStudent = async (e) => {
    e.preventDefault();
    if (!targetRoom || !selectedStudentId) return;
    setAssignError('');
    setAssigning(true);
    try {
      const res = await api.post(`/rooms/${targetRoom._id}/assign`, {
        studentId: selectedStudentId,
      });
      setFeedback(res.data.message || 'Student assigned successfully.');
      setAssignModalOpen(false);
      await loadData();
    } catch (err) {
      setAssignError(getErrorMessage(err, 'Unable to assign student to room.'));
    } finally {
      setAssigning(false);
    }
  };

  const handleUnassignStudent = async (roomId, studentId, studentName) => {
    try {
      setError('');
      const res = await api.post(`/rooms/${roomId}/unassign`, { studentId });
      setFeedback(res.data.message || `Unassigned ${studentName}.`);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to unassign student.'));
    }
  };

  const assignableStudents = students.filter(
    (s) => !s.assignedRoom || s.assignedRoom._id !== targetRoom?._id
  );

  return (
    <Layout
      title="Room Management"
      subtitle="Manage hostel rooms, capacities, and student room allocations"
      actions={
        <button type="button" onClick={openAddRoomModal} className="btn-primary">
          + Add Room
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
          <div className="flex items-center gap-2">
            {['All', 'Available', 'Occupied'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  statusFilter === tab
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room number, block, or type..."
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
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card h-56 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          No rooms match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const isFull = room.occupiedCount >= room.capacity;
            const fillPct = room.capacity > 0 ? Math.round((room.occupiedCount / room.capacity) * 100) : 0;

            return (
              <div key={room._id} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">{room.roomNumber}</h3>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {room.type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {room.block} • Floor {room.floor} • ₹{Number(room.monthlyFee).toLocaleString('en-IN')}/mo
                      </p>
                    </div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isFull
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {room.status}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600">Occupancy</span>
                      <span className="font-semibold text-slate-900">
                        {room.occupiedCount} / {room.capacity} Beds
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isFull ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Assigned Students
                    </p>
                    {(room.occupants || []).length === 0 ? (
                      <p className="text-xs italic text-slate-400">No students assigned yet</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {room.occupants.map((occ) => (
                          <li
                            key={occ._id}
                            className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800">{occ.name}</p>
                              <p className="font-mono text-[11px] text-slate-500">{occ.studentId}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUnassignStudent(room._id, occ._id, occ.name)}
                              className="ml-2 shrink-0 text-[11px] font-semibold text-rose-600 hover:text-rose-800"
                            >
                              Unassign
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => openAssignModal(room)}
                    className="btn-primary flex-1 px-3 py-1.5 text-xs"
                  >
                    {isFull ? 'Room Full' : '+ Assign Student'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditRoomModal(room)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(room)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Room Modal */}
      <Modal
        isOpen={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add New Room'}
      >
        {roomFormError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {roomFormError}
          </div>
        )}

        <form onSubmit={handleSaveRoom} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Room Number *</label>
              <input
                type="text"
                required
                value={roomForm.roomNumber}
                onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value.toUpperCase() })}
                placeholder="e.g., A-104"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Block *</label>
              <input
                type="text"
                required
                value={roomForm.block}
                onChange={(e) => setRoomForm({ ...roomForm, block: e.target.value })}
                placeholder="Block A"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Room Type *</label>
              <select
                value={roomForm.type}
                onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value })}
                className="input-field"
              >
                <option value="Single">Single</option>
                <option value="Double">Double</option>
                <option value="Triple">Triple</option>
                <option value="Dormitory">Dormitory</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Bed Capacity *</label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={roomForm.capacity}
                onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Floor</label>
              <input
                type="number"
                min={0}
                required
                value={roomForm.floor}
                onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Monthly Fee (₹) *</label>
              <input
                type="number"
                min={0}
                required
                value={roomForm.monthlyFee}
                onChange={(e) => setRoomForm({ ...roomForm, monthlyFee: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setRoomModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingRoom} className="btn-primary">
              {savingRoom ? 'Saving...' : editingRoom ? 'Update Room' : 'Add Room'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Student Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={`Assign Student to Room ${targetRoom?.roomNumber || ''}`}
      >
        {assignError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {assignError}
          </div>
        )}

        <form onSubmit={handleAssignStudent} className="space-y-4">
          <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Available Beds:{' '}
            <span className="font-semibold text-slate-900">
              {targetRoom ? targetRoom.capacity - targetRoom.occupiedCount : 0}
            </span>{' '}
            of {targetRoom?.capacity || 0}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Select Student *</label>
            <select
              required
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="input-field"
            >
              <option value="">-- Choose a student --</option>
              {assignableStudents.map((stu) => (
                <option key={stu._id} value={stu._id}>
                  {stu.name} ({stu.studentId}) —{' '}
                  {stu.assignedRoom ? `Currently in ${stu.assignedRoom.roomNumber}` : 'Unassigned'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setAssignModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={assigning || !selectedStudentId} className="btn-primary">
              {assigning ? 'Assigning...' : 'Assign to Room'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};

export default Rooms;
