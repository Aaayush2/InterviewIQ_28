import React from 'react';
import { useAuth } from '../AuthContext';
import { Navigate } from 'react-router-dom';
import { Mic, Briefcase, BrainCircuit, Trophy } from 'lucide-react';
import { motion } from 'motion/react';

export default function Login() {
  const { user, loginWithGoogle } = useAuth();

  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-600/20 blur-[120px]" />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex justify-center"
        >
          <div className="bg-indigo-500/20 p-4 rounded-2xl border border-indigo-500/30 shadow-[0_0_30px_rgba(99,102,241,0.3)]">
            <Mic className="w-10 h-10 text-indigo-400" />
          </div>
        </motion.div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-white tracking-tight">
          AI Interview Coach
        </h2>
        <p className="mt-2 text-center text-sm text-slate-400">
          Master your next interview with real-time AI feedback
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="glass-card py-8 px-4 sm:rounded-3xl sm:px-10">
          <div className="space-y-6">
            <button
              onClick={loginWithGoogle}
              className="w-full flex justify-center py-3 px-4 border border-white/10 rounded-xl shadow-sm bg-white/5 text-sm font-medium text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all"
            >
              <img
                className="h-5 w-5 mr-2"
                src="https://www.svgrepo.com/show/475656/google-color.svg"
                alt="Google logo"
              />
              Continue with Google
            </button>
          </div>

          <div className="mt-8">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-slate-900 text-slate-400">Features</span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center p-4 bg-white/5 border border-white/5 rounded-xl text-center">
                <Briefcase className="w-6 h-6 text-indigo-400 mb-2" />
                <span className="text-xs font-medium text-slate-300">Role-Specific</span>
              </div>
              <div className="flex flex-col items-center p-4 bg-white/5 border border-white/5 rounded-xl text-center">
                <BrainCircuit className="w-6 h-6 text-emerald-400 mb-2" />
                <span className="text-xs font-medium text-slate-300">Smart Follow-ups</span>
              </div>
              <div className="flex flex-col items-center p-4 bg-white/5 border border-white/5 rounded-xl text-center">
                <Mic className="w-6 h-6 text-rose-400 mb-2" />
                <span className="text-xs font-medium text-slate-300">Voice Mode</span>
              </div>
              <div className="flex flex-col items-center p-4 bg-white/5 border border-white/5 rounded-xl text-center">
                <Trophy className="w-6 h-6 text-amber-400 mb-2" />
                <span className="text-xs font-medium text-slate-300">Detailed Reports</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
