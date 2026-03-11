import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Briefcase, FileText, Settings, User, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';

export default function InterviewSetup() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    jobRole: '',
    jobDescription: '',
    experienceLevel: 'Fresher',
    interviewType: 'Technical',
    personality: 'Friendly',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    try {
      const sessionData = {
        userId: user.uid,
        jobRole: formData.jobRole,
        jobDescription: formData.jobDescription,
        experienceLevel: formData.experienceLevel,
        interviewType: formData.interviewType,
        personality: formData.personality,
        status: 'in-progress',
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'sessions'), sessionData);
      navigate(`/interview/${docRef.id}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'sessions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-3xl mx-auto pb-24 md:pb-8">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Setup Interview</h1>
        <p className="text-slate-400 mt-1">Configure Alex, your AI interviewer, and role details.</p>
      </div>

      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="glass-card rounded-2xl overflow-hidden">
        <form onSubmit={handleSubmit} className="p-4 sm:p-8 space-y-8">
          
          {/* Role Details */}
          <div className="space-y-6">
            <div className="flex items-center gap-3 border-b border-white/10 pb-4">
              <div className="bg-indigo-500/20 p-2 rounded-lg border border-indigo-500/30">
                <Briefcase className="w-5 h-5 text-indigo-400" />
              </div>
              <h2 className="text-lg font-semibold text-white">Role Information</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Target Job Role</label>
                <input
                  type="text"
                  name="jobRole"
                  required
                  placeholder="e.g. Frontend Developer"
                  value={formData.jobRole}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 bg-slate-900/50 border border-white/10 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm text-white placeholder-slate-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Experience Level</label>
                <select
                  name="experienceLevel"
                  value={formData.experienceLevel}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 bg-slate-900/50 border border-white/10 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm text-white"
                >
                  <option value="Fresher" className="bg-slate-800">Fresher (0-1 years)</option>
                  <option value="Junior" className="bg-slate-800">Junior (1-3 years)</option>
                  <option value="Mid-Level" className="bg-slate-800">Mid-Level (3-5 years)</option>
                  <option value="Senior" className="bg-slate-800">Senior (5+ years)</option>
                  <option value="Lead/Manager" className="bg-slate-800">Lead / Manager</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Job Description (Optional but recommended)</label>
              <textarea
                name="jobDescription"
                rows={4}
                placeholder="Paste the job description or key skills here..."
                value={formData.jobDescription}
                onChange={handleChange}
                className="w-full px-4 py-3 bg-slate-900/50 border border-white/10 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm resize-none text-white placeholder-slate-500"
              />
            </div>
          </div>

          {/* Interview Settings */}
          <div className="space-y-6 pt-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-4">
              <div className="bg-emerald-500/20 p-2 rounded-lg border border-emerald-500/30">
                <Settings className="w-5 h-5 text-emerald-400" />
              </div>
              <h2 className="text-lg font-semibold text-white">Interview Settings</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Interview Type</label>
                <select
                  name="interviewType"
                  value={formData.interviewType}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 bg-slate-900/50 border border-white/10 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm text-white"
                >
                  <option value="Technical" className="bg-slate-800">Technical Interview</option>
                  <option value="HR" className="bg-slate-800">HR / Behavioral Interview</option>
                  <option value="System Design" className="bg-slate-800">System Design Interview</option>
                  <option value="General" className="bg-slate-800">General Fit Interview</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Interviewer Personality</label>
                <select
                  name="personality"
                  value={formData.personality}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 bg-slate-900/50 border border-white/10 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-sm text-white"
                >
                  <option value="Friendly" className="bg-slate-800">Friendly & Encouraging</option>
                  <option value="Professional" className="bg-slate-800">Professional & Neutral</option>
                  <option value="Strict" className="bg-slate-800">Strict & Challenging</option>
                  <option value="FAANG" className="bg-slate-800">FAANG Style (Deep probing)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex justify-end">
            <button
              type="submit"
              disabled={loading || !formData.jobRole}
              className="inline-flex items-center justify-center w-full sm:w-auto gap-2 px-6 py-3 bg-indigo-500 text-white font-medium rounded-xl hover:bg-indigo-600 focus:ring-4 focus:ring-indigo-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
            >
              {loading ? 'Preparing Interview...' : 'Start Interview'}
              {!loading && <ArrowRight className="w-5 h-5" />}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
