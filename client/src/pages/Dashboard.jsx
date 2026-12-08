import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import api, { getErrorMessage } from '../services/api';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard statistics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const summary = data?.summary || {
    totalStudents: 0,
    totalRooms: 0,
    availableRooms: 0,
    occupiedRooms: 0,
    pendingPaymentsCount: 0,
    pendingFeeAmount: 0,
    collectedFeeAmount: 0,
    paidPaymentsCount: 0,
    totalCapacity: 0,
    totalOccupiedBeds: 0,
  };

  const bedOccupancyPct =
    summary.totalCapacity > 0
      ? Math.round((summary.totalOccupiedBeds / summary.totalCapacity) * 100)
      : 0;

  const totalFeesBilled = summary.collectedFeeAmount + summary.pendingFeeAmount;
  const collectionPct =
    totalFeesBilled > 0 ? Math.round((summary.collectedFeeAmount / totalFeesBilled) * 100) : 0;

  return (
    <Layout
      title="Dashboard"
      subtitle="Overview of students, room occupancy, and hostel fee status"
      actions={
        <button type="button" onClick={fetchDashboard} className="btn-secondary text-xs sm:text-sm">
          Refresh
        </button>
      }
    >
      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(5)].map((_, idx) => (
            <div key={idx} className="card h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              title="Total Students"
              value={summary.totalStudents}
              subtitle={`${summary.totalOccupiedBeds} beds assigned`}
              accent="indigo"
              icon={
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
            />
            <StatCard
              title="Total Rooms"
              value={summary.totalRooms}
              subtitle={`${summary.totalCapacity} total beds`}
              accent="sky"
              icon={
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
                </svg>
              }
            />
            <StatCard
              title="Available Rooms"
              value={summary.availableRooms}
              subtitle="Have vacant beds"
              accent="emerald"
              icon={
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
            <StatCard
              title="Occupied Rooms"
              value={summary.occupiedRooms}
              subtitle="At full capacity"
              accent="amber"
              icon={
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              }
            />
            <StatCard
              title="Pending Fees"
              value={summary.pendingPaymentsCount}
              subtitle={formatCurrency(summary.pendingFeeAmount)}
              accent="rose"
              icon={
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
          </div>

          {/* Simple visual summary charts */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Hostel Bed Occupancy</h3>
                  <p className="text-xs text-slate-500">
                    {summary.totalOccupiedBeds} of {summary.totalCapacity} beds occupied
                  </p>
                </div>
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                  {bedOccupancyPct}% Full
                </span>
              </div>

              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                  style={{ width: `${bedOccupancyPct}%` }}
                />
              </div>

              <div className="mt-5 space-y-2.5">
                {(data?.roomsOverview || []).slice(0, 5).map((room) => {
                  const pct =
                    room.capacity > 0 ? Math.round((room.occupiedCount / room.capacity) * 100) : 0;
                  return (
                    <div key={room._id} className="flex items-center gap-3 text-xs">
                      <span className="w-16 font-semibold text-slate-700">{room.roomNumber}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            room.status === 'Occupied' ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-14 text-right font-medium text-slate-600">
                        {room.occupiedCount}/{room.capacity} beds
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 text-right">
                <Link to="/rooms" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                  Manage all rooms →
                </Link>
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Fee Collection Summary</h3>
                  <p className="text-xs text-slate-500">
                    {summary.paidPaymentsCount} paid vs {summary.pendingPaymentsCount} pending records
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  {collectionPct}% Collected
                </span>
              </div>

              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-rose-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${collectionPct}%` }}
                />
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3.5">
                  <p className="text-xs font-medium text-emerald-700">Total Collected</p>
                  <p className="mt-1 text-xl font-bold text-emerald-900">
                    {formatCurrency(summary.collectedFeeAmount)}
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-600">
                    {summary.paidPaymentsCount} payment(s)
                  </p>
                </div>
                <div className="rounded-lg border border-rose-100 bg-rose-50/50 p-3.5">
                  <p className="text-xs font-medium text-rose-700">Total Pending</p>
                  <p className="mt-1 text-xl font-bold text-rose-900">
                    {formatCurrency(summary.pendingFeeAmount)}
                  </p>
                  <p className="mt-0.5 text-xs text-rose-600">
                    {summary.pendingPaymentsCount} due record(s)
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 text-right">
                <Link to="/fees" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                  View fee records →
                </Link>
              </div>
            </div>
          </div>

          {/* Recent Students & Recent Fee Payments */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="text-base font-semibold text-slate-900">Recent Students</h3>
                <Link to="/students" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                  View all
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Student</th>
                      <th className="px-5 py-3 font-medium">ID</th>
                      <th className="px-5 py-3 font-medium">Room</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.recentStudents || []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-5 py-6 text-center text-xs text-slate-500">
                          No students registered yet.
                        </td>
                      </tr>
                    ) : (
                      data.recentStudents.map((stu) => (
                        <tr key={stu._id} className="hover:bg-slate-50">
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{stu.name}</p>
                            <p className="text-xs text-slate-500">{stu.course}</p>
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-600">{stu.studentId}</td>
                          <td className="px-5 py-3">
                            {stu.assignedRoom ? (
                              <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                                {stu.assignedRoom.roomNumber}
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                                Unassigned
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="text-base font-semibold text-slate-900">Recent Fee Records</h3>
                <Link to="/fees" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                  View all
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Student</th>
                      <th className="px-5 py-3 font-medium">Month</th>
                      <th className="px-5 py-3 font-medium">Amount</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.recentFees || []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-6 text-center text-xs text-slate-500">
                          No fee records found.
                        </td>
                      </tr>
                    ) : (
                      data.recentFees.map((fee) => (
                        <tr key={fee._id} className="hover:bg-slate-50">
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{fee.student?.name || 'N/A'}</p>
                            <p className="text-xs text-slate-500">{fee.student?.studentId || '-'}</p>
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-600">{fee.month}</td>
                          <td className="px-5 py-3 font-medium text-slate-900">
                            {formatCurrency(fee.amount)}
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                fee.status === 'Paid'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {fee.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
};

export default Dashboard;
