import { useEffect, useState, useCallback } from 'react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import api, { getErrorMessage } from '../services/api';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const getDefaultMonth = () =>
  new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

const EMPTY_FEE_FORM = {
  student: '',
  amount: 5000,
  month: getDefaultMonth(),
  status: 'Paid',
  paymentMethod: 'UPI',
  transactionId: '',
  remarks: '',
};

const Fees = () => {
  const [fees, setFees] = useState([]);
  const [summary, setSummary] = useState({
    collectedAmount: 0,
    pendingAmount: 0,
    paidCount: 0,
    pendingCount: 0,
  });
  const [students, setStudents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [studentFilter, setStudentFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FEE_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (studentFilter) params.studentId = studentFilter;
      if (search.trim()) params.search = search.trim();

      const [feesRes, studentsRes] = await Promise.all([
        api.get('/fees', { params }),
        api.get('/students'),
      ]);
      setFees(feesRes.data.data || []);
      setSummary(
        feesRes.data.summary || {
          collectedAmount: 0,
          pendingAmount: 0,
          paidCount: 0,
          pendingCount: 0,
        }
      );
      setStudents(studentsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch fee records.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, studentFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openAddModal = () => {
    setForm({ ...EMPTY_FEE_FORM, month: getDefaultMonth() });
    setFormError('');
    setModalOpen(true);
  };

  const handleStudentSelect = (stuId) => {
    const chosen = students.find((s) => s._id === stuId);
    const defaultFee = chosen?.assignedRoom?.monthlyFee || form.amount || 4500;
    setForm((prev) => ({
      ...prev,
      student: stuId,
      amount: defaultFee,
    }));
  };

  const handleCreateFee = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const res = await api.post('/fees', {
        ...form,
        amount: Number(form.amount),
      });
      setFeedback(res.data.message || 'Fee record saved.');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to record fee payment.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (fee) => {
    const nextStatus = fee.status === 'Paid' ? 'Pending' : 'Paid';
    try {
      setError('');
      await api.put(`/fees/${fee._id}`, {
        status: nextStatus,
        paymentMethod: nextStatus === 'Paid' ? 'UPI' : 'N/A',
      });
      setFeedback(
        `Marked ${fee.student?.name || 'student'} (${fee.month}) fee as ${nextStatus}.`
      );
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update fee status.'));
    }
  };

  const handleDeleteFee = async (fee) => {
    const confirmed = window.confirm(
      `Delete fee record for ${fee.student?.name || 'this student'} (${fee.month})?`
    );
    if (!confirmed) return;
    try {
      setError('');
      await api.delete(`/fees/${fee._id}`);
      setFeedback('Fee record deleted.');
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete fee record.'));
    }
  };

  return (
    <Layout
      title="Fee Management"
      subtitle="Record hostel fee payments, track dues, and inspect payment history"
      actions={
        <button type="button" onClick={openAddModal} className="btn-primary">
          + Record Fee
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

      {/* Summary strip */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="card flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Collected Fees ({summary.paidCount})
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {formatCurrency(summary.collectedAmount)}
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Paid
          </span>
        </div>

        <div className="card flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Pending Fees ({summary.pendingCount})
            </p>
            <p className="mt-1 text-2xl font-bold text-rose-700">
              {formatCurrency(summary.pendingAmount)}
            </p>
          </div>
          <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
            Pending
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-6 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Paid', 'Pending'].map((tab) => (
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

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              className="input-field sm:w-56"
            >
              <option value="">All Students</option>
              {students.map((stu) => (
                <option key={stu._id} value={stu._id}>
                  {stu.name} ({stu.studentId})
                </option>
              ))}
            </select>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search month, student, TXN ID..."
              className="input-field sm:w-64"
            />
          </div>
        </div>
      </div>

      {/* Fee history table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Student</th>
                <th className="px-5 py-3.5 font-semibold">Room</th>
                <th className="px-5 py-3.5 font-semibold">Month</th>
                <th className="px-5 py-3.5 font-semibold">Amount</th>
                <th className="px-5 py-3.5 font-semibold">Payment Info</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    Loading fee records...
                  </td>
                </tr>
              ) : fees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No fee records found matching the selected filters.
                  </td>
                </tr>
              ) : (
                fees.map((fee) => (
                  <tr key={fee._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{fee.student?.name || 'N/A'}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {fee.student?.studentId || '-'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {fee.room?.roomNumber || 'Unassigned'}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-800">{fee.month}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(fee.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {fee.status === 'Paid' ? (
                        <div>
                          <p className="font-medium text-slate-800">{fee.paymentMethod}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {fee.transactionId || '-'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Not paid yet</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          fee.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {fee.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(fee)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            fee.status === 'Paid'
                              ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {fee.status === 'Paid' ? 'Mark Pending' : 'Mark Paid'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFee(fee)}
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
        title="Record Hostel Fee Payment"
      >
        {formError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {formError}
          </div>
        )}

        <form onSubmit={handleCreateFee} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Student *</label>
            <select
              required
              value={form.student}
              onChange={(e) => handleStudentSelect(e.target.value)}
              className="input-field"
            >
              <option value="">-- Select student --</option>
              {students.map((stu) => (
                <option key={stu._id} value={stu._id}>
                  {stu.name} ({stu.studentId})
                  {stu.assignedRoom ? ` - Room ${stu.assignedRoom.roomNumber}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Billing Month *</label>
              <input
                type="text"
                required
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                placeholder="e.g., January 2027"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Amount (₹) *</label>
              <input
                type="number"
                min={1}
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Payment Status *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            {form.status === 'Paid' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Payment Method</label>
                <select
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  className="input-field"
                >
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            )}
          </div>

          {form.status === 'Paid' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Transaction ID (optional)
              </label>
              <input
                type="text"
                value={form.transactionId}
                onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                placeholder="Auto-generated if left blank"
                className="input-field"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Remarks</label>
            <input
              type="text"
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="Monthly hostel & mess fee"
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Fee Record'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};

export default Fees;
