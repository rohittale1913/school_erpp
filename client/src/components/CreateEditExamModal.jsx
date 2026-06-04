import React, { useState, useEffect } from 'react';
import { FiX, FiPlus, FiEdit2 } from 'react-icons/fi';
import { examAPI, classAPI, classAssignmentAPI } from '../services/api';

const CreateEditExamModal = ({ isOpen, onClose, onSuccess, examData = null }) => {
  const [formData, setFormData] = useState({
    examName: '',
    examType: 'unit_test',
    classId: '',
    subjects: [],
    startDate: '',
    endDate: '',
    totalMarks: 100,
    passingMarks: 40,
    academicYear: new Date().getFullYear().toString(),
    description: ''
  });

  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const examTypes = [
    { value: 'unit_test', label: 'Unit Test' },
    { value: 'midterm', label: 'Mid Term' },
    { value: 'final', label: 'Final' },
    { value: 'quiz', label: 'Quiz' },
    { value: 'practical', label: 'Practical' }
  ];

  const generateExamName = (examType) => {
    const typeLabels = {
      'unit_test': 'Unit Test',
      'midterm': 'Mid Term',
      'final': 'Final Exam',
      'quiz': 'Quiz',
      'practical': 'Practical Exam'
    };
    return typeLabels[examType] || examType;
  };

  useEffect(() => {
    if (isOpen) {
      fetchClasses();
      if (examData) {
        setFormData({
          examName: examData.examName || '',
          examType: examData.examType || 'unit_test',
          classId: examData.classId?._id || examData.classId || '',
          subjects: examData.subjects || [],
          startDate: examData.startDate?.split('T')[0] || '',
          endDate: examData.endDate?.split('T')[0] || '',
          totalMarks: examData.totalMarks || 100,
          passingMarks: examData.passingMarks || 40,
          academicYear: examData.academicYear || new Date().getFullYear().toString(),
          description: examData.description || ''
        });
        if (examData.classId?._id || examData.classId) {
          fetchSubjects(examData.classId?._id || examData.classId);
        }
      } else {
        const defaultExamType = 'unit_test';
        setFormData({
          examName: generateExamName(defaultExamType),
          examType: defaultExamType,
          classId: '',
          subjects: [],
          startDate: '',
          endDate: '',
          totalMarks: 100,
          passingMarks: 40,
          academicYear: new Date().getFullYear().toString(),
          description: ''
        });
      }
    }
  }, [isOpen, examData]);

  const fetchClasses = async () => {
    try {
      const response = await classAssignmentAPI.getAllClasses();
      const classesArray = Array.isArray(response) ? response : (response.data || []);
      setClasses(classesArray);
    } catch (err) {
      console.error('Failed to fetch classes:', err);
      setError('Failed to load classes');
    }
  };

  const fetchSubjects = async (classId) => {
    try {
      setSubjects([]);
      if (!classId) return;
      
      const response = await classAssignmentAPI.getSubjectsForClass(classId);
      
      // Handle different response formats
      let subjectsArray = [];
      if (Array.isArray(response)) {
        subjectsArray = response;
      } else if (response.data) {
        subjectsArray = Array.isArray(response.data) ? response.data : (response.data.subjects || []);
      }
      
      // Process subjects - keep as strings or use subjectName
      const processedSubjects = subjectsArray.map((subject) => {
        if (typeof subject === 'string') {
          return {
            value: subject.trim(),
            label: subject.trim()
          };
        }
        const name = (subject.subjectName || subject.name || '').trim();
        return {
          value: name,
          label: name
        };
      })
      // Remove duplicates
      .filter((subject, idx, arr) => arr.findIndex(s => s.value === subject.value) === idx);
      
      setSubjects(processedSubjects);
      console.log('Loaded subjects for class:', processedSubjects);
    } catch (err) {
      console.error('Failed to fetch subjects:', err);
      setSubjects([]);
    }
  };

  const handleClassChange = async (e) => {
    const classId = e.target.value;
    setFormData({ ...formData, classId, subjects: [] });
    if (classId) {
      await fetchSubjects(classId);
    }
  };

  const handleExamTypeChange = (e) => {
    const examType = e.target.value;
    const newExamName = generateExamName(examType);
    setFormData({ ...formData, examType, examName: newExamName });
  };

  const handleSubjectChange = (e) => {
    const selectedValue = e.target.value;
    setFormData(prev => ({
      ...prev,
      subjects: selectedValue ? [selectedValue] : []
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Validation
      if (!formData.examName.trim()) {
        setError('Exam name is required');
        setLoading(false);
        return;
      }
      if (!formData.classId) {
        setError('Please select a class');
        setLoading(false);
        return;
      }
      if (!formData.startDate || !formData.endDate) {
        setError('Start and end dates are required');
        setLoading(false);
        return;
      }
      if (new Date(formData.startDate) > new Date(formData.endDate)) {
        setError('Start date cannot be after end date');
        setLoading(false);
        return;
      }
      if (formData.totalMarks <= 0) {
        setError('Total marks must be greater than 0');
        setLoading(false);
        return;
      }
      if (formData.passingMarks > formData.totalMarks) {
        setError('Passing marks cannot be greater than total marks');
        setLoading(false);
        return;
      }

      const payload = {
        ...formData,
        subjects: formData.subjects.length > 0 ? formData.subjects : []
      };

      if (examData?._id) {
        await examAPI.update(examData._id, payload);
        setSuccess('Exam updated successfully!');
      } else {
        await examAPI.create(payload);
        setSuccess('Exam created successfully!');
      }

      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1000);
    } catch (err) {
      console.error('Error:', err);
      setError(err.response?.data?.message || 'Failed to save exam');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-indigo-600 p-6 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            {examData ? <FiEdit2 className="text-lg" /> : <FiPlus className="text-lg" />}
            {examData ? 'Edit Exam' : 'Create New Exam'}
          </h2>
          <button
            onClick={onClose}
            className="text-white hover:bg-blue-700 p-2 rounded-lg transition"
          >
            <FiX className="text-2xl" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Error/Success Messages */}
          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
              <p className="text-red-700 font-medium">{error}</p>
            </div>
          )}
          {success && (
            <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded">
              <p className="text-green-700 font-medium">{success}</p>
            </div>
          )}

          {/* Row 1: Exam Type */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Exam Type *</label>
            <select
              name="examType"
              value={formData.examType}
              onChange={handleExamTypeChange}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              disabled={loading}
            >
              {examTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          {/* Row 2: Class and Academic Year */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Class *</label>
              <select
                value={formData.classId}
                onChange={handleClassChange}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              >
                <option value="">Select a class</option>
                {classes.map(cls => (
                  <option key={cls._id} value={cls._id}>
                    {cls.className} {cls.section ? `- ${cls.section}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Academic Year</label>
              <input
                type="text"
                name="academicYear"
                value={formData.academicYear}
                onChange={handleChange}
                placeholder="e.g., 2024-2025"
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              />
            </div>
          </div>

          {/* Subjects Dropdown */}
          {subjects.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Subject *</label>
              <select
                value={formData.subjects[0] || ''}
                onChange={handleSubjectChange}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              >
                <option value="">Select a subject</option>
                {subjects.map(subject => (
                  <option key={subject.value} value={subject.value}>
                    {subject.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Row 2: Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Start Date *</label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">End Date *</label>
              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              />
            </div>
          </div>

          {/* Row 3: Marks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Total Marks</label>
              <input
                type="number"
                name="totalMarks"
                value={formData.totalMarks}
                onChange={handleChange}
                min="1"
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Passing Marks</label>
              <input
                type="number"
                name="passingMarks"
                value={formData.passingMarks}
                onChange={handleChange}
                min="0"
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Additional exam details..."
              rows="3"
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition resize-none"
              disabled={loading}
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg font-semibold text-white hover:shadow-lg transition disabled:opacity-50"
              disabled={loading}
            >
              {loading ? 'Saving...' : (examData ? 'Update Exam' : 'Create Exam')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateEditExamModal;
