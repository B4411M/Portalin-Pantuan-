import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';

interface AttendanceRecord {
  id: string;
  check_in: string;
  check_out: string | null;
  status: string;
  notes: string | null;
}

function Attendance() {
  const { user } = useAuth();
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [currentRecord, setCurrentRecord] = useState<AttendanceRecord | null>(null);
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadEmployeeData() {
      if (!user) return;

      try {
        const { data: employee, error: employeeError } = await supabase
          .from('employees')
          .select('id')
          .eq('user_id', user.id)
          .single();

        if (employeeError) throw employeeError;
        setEmployeeId(employee.id);

        // Check for existing attendance record for today
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const { data: attendanceData, error: attendanceError } = await supabase
          .from('attendance')
          .select('*')
          .eq('employee_id', employee.id)
          .gte('check_in', today.toISOString())
          .lt('check_in', new Date(today.getTime() + 24 * 60 * 60 * 1000).toISOString())
          .single();

        if (attendanceError && attendanceError.code !== 'PGRST116') {
          throw attendanceError;
        }

        setCurrentRecord(attendanceData || null);
      } catch (error) {
        console.error('Error loading employee data:', error);
        setError('Failed to load attendance data');
      } finally {
        setIsLoading(false);
      }
    }

    loadEmployeeData();
  }, [user]);

  const handleCheckIn = async () => {
    if (!employeeId) return;

    try {
      const { data, error } = await supabase
        .from('attendance')
        .insert([
          {
            employee_id: employeeId,
            check_in: new Date().toISOString(),
            status: 'present',
            notes: notes.trim() || null,
          },
        ])
        .select()
        .single();

      if (error) throw error;
      setCurrentRecord(data);
      setNotes('');
    } catch (error) {
      console.error('Error checking in:', error);
      setError('Failed to check in');
    }
  };

  const handleCheckOut = async () => {
    if (!currentRecord) return;

    try {
      const { data, error } = await supabase
        .from('attendance')
        .update({
          check_out: new Date().toISOString(),
          notes: notes.trim() || currentRecord.notes,
        })
        .eq('id', currentRecord.id)
        .select()
        .single();

      if (error) throw error;
      setCurrentRecord(data);
      setNotes('');
    } catch (error) {
      console.error('Error checking out:', error);
      setError('Failed to check out');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Attendance</h2>

        {error && (
          <div className="mb-4 p-4 text-red-700 bg-red-100 rounded-lg">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Today's Status</h3>
            {currentRecord ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Check In Time</p>
                    <p className="text-lg font-medium text-gray-900">
                      {format(new Date(currentRecord.check_in), 'HH:mm')}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Check Out Time</p>
                    <p className="text-lg font-medium text-gray-900">
                      {currentRecord.check_out
                        ? format(new Date(currentRecord.check_out), 'HH:mm')
                        : '-'}
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="notes" className="block text-sm font-medium text-gray-700">
                    Notes
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Add any notes about your attendance..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                {!currentRecord.check_out && (
                  <button
                    onClick={handleCheckOut}
                    className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                  >
                    Check Out
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-gray-600">You haven't checked in today.</p>

                <div>
                  <label htmlFor="notes" className="block text-sm font-medium text-gray-700">
                    Notes
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Add any notes for your check-in..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <button
                  onClick={handleCheckIn}
                  className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus: ring-indigo-500"
                >
                  Check In
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Attendance;