import React, { useState, useEffect } from 'react';
import { FiEdit2, FiSave, FiX, FiAlertCircle } from 'react-icons/fi';
import { examAPI, classAssignmentAPI } from '../services/api';

const TeacherMarksEntry = ({ isOpen, onClose, onSuccess, examId }) => {
  const [exam, setExam] = useState(null);
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingMarks, setEditingMarks] = useState({});

  const gradeRanges = {
    A: { min: 90, max: 100, grade: 'A', remarks: 'Excellent' },
    B: { min: 80, max: 89, grade: 'B', remarks: 'Very Good' },
    C: { min: 70, max: 79, grade: 'C', remarks: 'Good' },
    D: { min: 60, max: 69, grade: 'D', remarks: 'Satisfactory' },
    F: { min: 0, max: 59, grade: 'F', remarks: 'Failed' }
  };

  useEffect(() => {
    if (isOpen && examId) {
      fetchExamData();
    }
  }, [isOpen, examId]);

  const fetchExamData = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Fetch exam details
      const examResponse = await examAPI.getExam(examId);
      const examData = examResponse.data || examResponse;
      
      if (!examData) {
        setError('Exam not found');
        setLoading(false);
        return;
      }
      
      setExam(examData);

      // Fetch students for the class using className and section
      if (examData.classId) {
        const className = typeof examData.classId === 'object' ? examData.classId.className : examData.classId;
        const section = typeof examData.classId === 'object' ? examData.classId.section : '';
        
        const studentsResponse = await classAssignmentAPI.getClassStudents(className, section);
        const studentsArray = Array.isArray(studentsResponse) ? studentsResponse : (studentsResponse.data || []);
        setStudents(studentsArray);

        // Initialize marks object
        const marksObj = {};
        studentsArray.forEach(student => {
          marksObj[student._id] = '';
        });
        setMarks(marksObj);
      }
    } catch (err) {
      console.error('Error fetching exam data:', err);
      setError(err.response?.data?.message || 'Failed to load exam data');
    } finally {
      setLoading(false);
    }
  };

  const calculateGrade = (marksObtained, totalMarks) => {
    if (!marksObtained || marksObtained === '' || !totalMarks) return null;
    
    const percentage = (marksObtained / totalMarks) * 100;
    
    for (const [key, range] of Object.entries(gradeRanges)) {
      if (percentage >= range.min && percentage <= range.max) {
        return {
          grade: range.grade,
          remarks: range.remarks,
          percentage: percentage.toFixed(2)
        };
      }
    }
    return null;
  };

  const handleMarkChange = (studentId, value) => {
    setMarks(prev => ({
      ...prev,
      [studentId]: value === '' ? '' : Math.min(parseFloat(value) || 0, exam.totalMarks)
    }));
  };

  const handleSubmitMarks = async (studentId) => {
    try {
      if (marks[studentId] === '' || marks[studentId] === undefined) {
        setError('Please enter marks for this student');
        return;
      }

      const marksValue = parseFloat(marks[studentId]);
      if (isNaN(marksValue)) {
        setError('Invalid marks value');
        return;
      }

      setLoading(true);
      setError('');

      // Validate exam data
      if (!exam) {
        setError('Exam data not loaded');
        setLoading(false);
        return;
      }

      if (!exam.totalMarks) {
        setError('Exam totalMarks not set');
        setLoading(false);
        return;
      }

      if (!exam.subjects || exam.subjects.length === 0) {
        setError('Exam subjects not set');
        setLoading(false);
        return;
      }

      const gradeInfo = calculateGrade(marksValue, exam.totalMarks);
      
      const marksData = {
        examId: examId,
        studentId: studentId,
        subject: exam.subjects[0],
        marksObtained: marksValue,
        totalMarks: exam.totalMarks,
        grade: gradeInfo?.grade || 'F',
        percentage: parseFloat(gradeInfo?.percentage) || 0,
        remarks: gradeInfo?.remarks || 'Failed'
      };

      console.log('Submitting marks:', marksData);
      console.log('Exam data:', exam);
      console.log('Student ID type:', typeof studentId, 'value:', studentId);
      
      await examAPI.addMarks(marksData);

      setSuccess(`Marks submitted for student!`);
      setEditingMarks(prev => {
        const newEditing = { ...prev };
        delete newEditing[studentId];
        return newEditing;
      });

      setTimeout(() => {
        setSuccess('');
      }, 2000);
    } catch (err) {
      console.error('Error submitting marks:', err);
      setError(err.response?.data?.message || 'Failed to submit marks');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAllMarks = async () => {
    try {
      // Check if all students have marks
      const emptyMarks = students.some(student => marks[student._id] === '' || marks[student._id] === undefined);
      
      if (emptyMarks) {
        setError('Please enter marks for all students');
        return;
      }

      setLoading(true);
      setError('');

      // Submit all marks
      const marksList = students.map(student => {
        const marksValue = parseFloat(marks[student._id]);
        const gradeInfo = calculateGrade(marksValue, exam.totalMarks);
        
        return {
          examId: examId,
          studentId: student._id,
          subject: exam.subjects && exam.subjects.length > 0 ? exam.subjects[0] : '',
          marksObtained: marksValue,
          totalMarks: exam.totalMarks,
          grade: gradeInfo?.grade || 'F',
          percentage: parseFloat(gradeInfo?.percentage) || 0,
          remarks: gradeInfo?.remarks || 'Failed'
        };
      });

      // Submit each mark individually (or batch if API supports it)
      for (const markData of marksList) {
        await examAPI.addMarks(markData);
      }

      setSuccess('All marks submitted successfully!');
      
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1500);
    } catch (err) {
      console.error('Error submitting marks:', err);
      setError(err.response?.data?.message || 'Failed to submit marks');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-green-600 to-emerald-600 p-6 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <FiEdit2 className="text-lg" />
              Enter Marks - {exam?.examName}
            </h2>
            <p className="text-green-100 text-sm mt-1">Total Marks: {exam?.totalMarks}</p>
          </div>
          <button
            onClick={onClose}
            className="text-white hover:bg-green-700 p-2 rounded-lg transition"
          >
            <FiX className="text-2xl" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Error/Success Messages */}
          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded flex items-start gap-3">
              <FiAlertCircle className="text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-red-700 font-medium">{error}</p>
            </div>
          )}
          {success && (
            <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded">
              <p className="text-green-700 font-medium">{success}</p>
            </div>
          )}

          {/* Grade Legend */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm font-semibold text-blue-900 mb-2">Grade Calculation</p>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
              {Object.entries(gradeRanges).map(([key, range]) => (
                <div key={key} className="bg-white p-2 rounded border border-blue-200">
                  <div className="font-bold text-blue-600">{range.grade}</div>
                  <div className="text-blue-700">{range.min}-{range.max}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Marks Table */}
          {loading && students.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-slate-500">Loading student data...</p>
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-slate-500">No students found for this class</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-slate-800 to-slate-900 text-white sticky top-0">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Roll No</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Student Name</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Marks (out of {exam?.totalMarks})</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Grade Preview</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, index) => {
                    const gradeInfo = calculateGrade(marks[student._id], exam?.totalMarks);
                    const isEditing = editingMarks[student._id];
                    
                    return (
                      <tr key={student._id} className="border-b border-slate-100 hover:bg-slate-50 transition">
                        <td className="px-4 py-3 text-sm font-semibold text-slate-900">
                          {student.rollNumber || index + 1}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">
                          {student.fullName || student.name}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              max={exam?.totalMarks}
                              value={marks[student._id] || ''}
                              onChange={(e) => handleMarkChange(student._id, e.target.value)}
                              placeholder="Enter marks"
                              className="w-24 px-3 py-2 border border-green-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                              disabled={loading}
                              autoFocus
                            />
                          ) : (
                            <span className={`font-bold ${marks[student._id] !== undefined && marks[student._id] !== '' ? 'text-green-600' : 'text-slate-400'}`}>
                              {marks[student._id] !== undefined && marks[student._id] !== '' ? marks[student._id] : '-'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {gradeInfo ? (
                            <div className="flex items-center gap-2">
                              <span className={`px-3 py-1 rounded-full text-xs font-bold text-white ${
                                gradeInfo.grade === 'A' ? 'bg-green-600' :
                                gradeInfo.grade === 'B' ? 'bg-blue-600' :
                                gradeInfo.grade === 'C' ? 'bg-yellow-600' :
                                gradeInfo.grade === 'D' ? 'bg-orange-600' :
                                'bg-red-600'
                              }`}>
                                {gradeInfo.grade}
                              </span>
                              <span className="text-xs text-slate-600">{gradeInfo.percentage}%</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-xs">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {isEditing ? (
                            <button
                              onClick={() => handleSubmitMarks(student._id)}
                              className="px-4 py-2 bg-green-600 text-white rounded-lg text-xs font-semibold hover:bg-green-700 transition disabled:opacity-50 flex items-center gap-2"
                              disabled={loading}
                            >
                              <FiSave /> Save
                            </button>
                          ) : (
                            <button
                              onClick={() => setEditingMarks(prev => ({ ...prev, [student._id]: true }))}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition disabled:opacity-50 flex items-center gap-2"
                              disabled={loading}
                            >
                              <FiEdit2 /> Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Action Buttons */}
          {students.length > 0 && (
            <div className="flex gap-4 pt-4 border-t border-slate-200">
              <button
                onClick={onClose}
                className="flex-1 px-6 py-3 border border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitAllMarks}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 rounded-lg font-semibold text-white hover:shadow-lg transition disabled:opacity-50"
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Submit All Marks'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeacherMarksEntry;
