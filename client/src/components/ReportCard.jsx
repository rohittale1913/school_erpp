import React, { useState, useEffect } from 'react';
import { examAPI, studentAPI } from '../services/api';
import { FiDownload, FiAward, FiTrendingUp, FiBarChart2, FiRefreshCw } from 'react-icons/fi';

const ReportCard = () => {
  const [reportData, setReportData] = useState(null);
  const [allResults, setAllResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedExamType, setSelectedExamType] = useState('all');

  useEffect(() => {
    fetchReportCardData();
  }, []);

  const fetchReportCardData = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch student results
      const resultsResponse = await studentAPI.getMyResults();
      const results = Array.isArray(resultsResponse) 
        ? resultsResponse 
        : (resultsResponse.data?.results || []);

      setAllResults(results);

      // Calculate report card data
      calculateReportCard(results);
    } catch (err) {
      console.error('Error fetching report card:', err);
      setError(err.response?.data?.message || 'Failed to load report card');
    } finally {
      setLoading(false);
    }
  };

  const calculateReportCard = (results) => {
    if (!results || results.length === 0) {
      setReportData(null);
      return;
    }

    // Group by exam
    const byExam = {};
    const bySubject = {};

    results.forEach(result => {
      // Group by exam
      const examId = result.examId?._id || result.examId;
      if (!byExam[examId]) {
        byExam[examId] = {
          examName: result.examId?.examName || 'Unknown Exam',
          examType: result.examId?.examType || 'unknown',
          subjects: [],
          totalMarks: 0,
          totalObtained: 0
        };
      }
      byExam[examId].subjects.push(result);
      byExam[examId].totalMarks += result.totalMarks || 0;
      byExam[examId].totalObtained += result.marksObtained || 0;

      // Group by subject
      const subjectName = typeof result.subject === 'string' ? result.subject : (result.subject?.subjectName || 'Unknown Subject');
      if (!bySubject[subjectName]) {
        bySubject[subjectName] = {
          name: subjectName,
          marks: [],
          totalMarks: 0,
          totalObtained: 0,
          averagePercentage: 0
        };
      }
      bySubject[subjectName].marks.push({
        exam: result.examId?.examName,
        marksObtained: result.marksObtained,
        totalMarks: result.totalMarks,
        percentage: result.percentage,
        grade: result.grade
      });
      bySubject[subjectName].totalMarks += result.totalMarks || 0;
      bySubject[subjectName].totalObtained += result.marksObtained || 0;
    });

    // Calculate average percentages
    Object.keys(bySubject).forEach(subjectName => {
      const subject = bySubject[subjectName];
      subject.averagePercentage = subject.totalMarks > 0 
        ? (subject.totalObtained / subject.totalMarks * 100).toFixed(2)
        : 0;
    });

    // Calculate overall stats
    const totalMarks = results.reduce((sum, r) => sum + (r.totalMarks || 0), 0);
    const totalObtained = results.reduce((sum, r) => sum + (r.marksObtained || 0), 0);
    const overallPercentage = totalMarks > 0 ? (totalObtained / totalMarks * 100).toFixed(2) : 0;
    const passedCount = results.filter(r => r.grade !== 'F').length;
    const failedCount = results.filter(r => r.grade === 'F').length;

    setReportData({
      byExam,
      bySubject,
      overall: {
        totalExams: Object.keys(byExam).length,
        totalSubjects: Object.keys(bySubject).length,
        totalMarks,
        totalObtained,
        overallPercentage,
        passedCount,
        failedCount
      }
    });
  };

  const getGradeColor = (grade) => {
    switch (grade) {
      case 'A':
        return 'bg-green-100 text-green-800';
      case 'B':
        return 'bg-blue-100 text-blue-800';
      case 'C':
        return 'bg-yellow-100 text-yellow-800';
      case 'D':
        return 'bg-orange-100 text-orange-800';
      case 'F':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-slate-100 text-slate-800';
    }
  };

  const getOverallGrade = (percentage) => {
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    return 'F';
  };

  const downloadReportCard = () => {
    if (!reportData) return;

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'STUDENT REPORT CARD\n\n';
    csvContent += `Overall Performance\n`;
    csvContent += `Total Exams,${reportData.overall.totalExams}\n`;
    csvContent += `Total Subjects,${reportData.overall.totalSubjects}\n`;
    csvContent += `Overall Marks,${reportData.overall.totalObtained}/${reportData.overall.totalMarks}\n`;
    csvContent += `Overall Percentage,${reportData.overall.overallPercentage}%\n`;
    csvContent += `Passed,${reportData.overall.passedCount}\n`;
    csvContent += `Failed,${reportData.overall.failedCount}\n\n`;

    csvContent += 'Subject-wise Performance\n';
    csvContent += 'Subject,Average %,Status\n';
    Object.keys(reportData.bySubject).forEach(subjectName => {
      const subject = reportData.bySubject[subjectName];
      const status = subject.averagePercentage >= 40 ? 'Pass' : 'Fail';
      csvContent += `${subjectName},${subject.averagePercentage}%,${status}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `report_card_${new Date().getTime()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600"></div>
          <p className="mt-4 text-slate-600 font-medium">Loading report card...</p>
        </div>
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        {error || 'No results found yet'}
      </div>
    );
  }

  const filteredExams = selectedExamType === 'all'
    ? Object.values(reportData.byExam)
    : Object.values(reportData.byExam).filter(exam => exam.examType === selectedExamType);

  return (
    <div className="space-y-6">
      {/* Overall Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-green-50 to-emerald-50 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-600 font-semibold uppercase tracking-wide">Overall Grade</p>
              <p className={`text-4xl font-bold mt-2 ${
                getOverallGrade(reportData.overall.overallPercentage) === 'A' ? 'text-green-600' :
                getOverallGrade(reportData.overall.overallPercentage) === 'B' ? 'text-blue-600' :
                getOverallGrade(reportData.overall.overallPercentage) === 'C' ? 'text-yellow-600' :
                getOverallGrade(reportData.overall.overallPercentage) === 'D' ? 'text-orange-600' :
                'text-red-600'
              }`}>
                {getOverallGrade(reportData.overall.overallPercentage)}
              </p>
            </div>
            <div className="text-green-600 text-5xl opacity-20">
              <FiAward />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-6">
          <p className="text-xs text-slate-600 font-semibold uppercase tracking-wide">Overall Percentage</p>
          <p className="text-3xl font-bold text-blue-600 mt-2">{reportData.overall.overallPercentage}%</p>
          <p className="text-xs text-slate-600 mt-2">
            {reportData.overall.totalObtained}/{reportData.overall.totalMarks} marks
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-purple-50 to-pink-50 p-6">
          <p className="text-xs text-slate-600 font-semibold uppercase tracking-wide">Passed</p>
          <p className="text-3xl font-bold text-purple-600 mt-2">{reportData.overall.passedCount}</p>
          <p className="text-xs text-slate-600 mt-2">out of {reportData.overall.totalExams} exams</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-orange-50 to-red-50 p-6">
          <p className="text-xs text-slate-600 font-semibold uppercase tracking-wide">Failed</p>
          <p className="text-3xl font-bold text-red-600 mt-2">{reportData.overall.failedCount}</p>
          <p className="text-xs text-slate-600 mt-2">out of {reportData.overall.totalExams} exams</p>
        </div>
      </div>

      {/* Subject-wise Performance */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <FiBarChart2 className="text-blue-600" />
          Subject-wise Performance
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-100 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Subject</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Average %</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Total Marks</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(reportData.bySubject).map((subject, idx) => (
                <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50 transition">
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">{subject.name}</td>
                  <td className="px-4 py-3 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{subject.averagePercentage}%</span>
                      <div className="w-24 h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            subject.averagePercentage >= 80 ? 'bg-green-500' :
                            subject.averagePercentage >= 60 ? 'bg-yellow-500' :
                            'bg-red-500'
                          }`}
                          style={{ width: `${subject.averagePercentage}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {subject.totalObtained}/{subject.totalMarks}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                      subject.averagePercentage >= 40 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {subject.averagePercentage >= 40 ? 'Pass' : 'Fail'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exam-wise Details */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FiTrendingUp className="text-blue-600" />
            Exam-wise Details
          </h3>
          <button
            onClick={downloadReportCard}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition flex items-center gap-2"
          >
            <FiDownload className="text-lg" />
            Download CSV
          </button>
        </div>

        {filteredExams.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-8 py-12 text-center">
            <p className="text-slate-600 font-medium">No exams found</p>
          </div>
        ) : (
          filteredExams.map((exam) => (
            <div key={exam.examName} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h4 className="font-bold text-slate-900">{exam.examName}</h4>
                  <p className="text-xs text-slate-600 mt-1">
                    Exam Type: {exam.examType.replace('_', ' ').toUpperCase()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-900">
                    {exam.totalObtained}/{exam.totalMarks}
                  </p>
                  <p className="text-xs text-slate-600">
                    {exam.totalMarks > 0 ? ((exam.totalObtained / exam.totalMarks) * 100).toFixed(2) : 0}%
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {exam.subjects.map((result, idx) => (
                  <div key={idx} className="flex justify-between items-center text-sm p-2 bg-slate-50 rounded">
                    <div>
                      <span className="font-medium text-slate-900">{result.subject?.subjectName || 'Unknown'}</span>
                      <span className="text-slate-600 ml-4">
                        {result.marksObtained}/{result.totalMarks}
                      </span>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-bold ${getGradeColor(result.grade)}`}>
                      {result.grade}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ReportCard;
