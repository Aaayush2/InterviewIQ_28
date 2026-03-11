import React, { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Plus, Trophy, Clock, Target, ChevronRight, Briefcase } from 'lucide-react';
import { motion } from 'motion/react';

interface Session {
  id: string;
  jobRole: string;
  interviewType: string;
  status: string;
  createdAt: string;
  overallScore?: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'sessions'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedSessions: Session[] = [];
      snapshot.forEach((doc) => {
        fetchedSessions.push({ id: doc.id, ...doc.data() } as Session);
      });
      // Sort in memory to avoid requiring a composite index
      fetchedSessions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setSessions(fetchedSessions);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      handleFirestoreError(error, OperationType.LIST, 'sessions');
    });

    return () => unsubscribe();
  }, [user]);

  const completedSessions = sessions.filter(s => s.status === 'completed');
  const avgScore = completedSessions.length > 0 
    ? completedSessions.reduce((acc, curr) => acc + (curr.overallScore || 0), 0) / completedSessions.length 
    : 0;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Welcome back, {user?.displayName?.split(' ')[0] || 'User'}</h1>
          <p className="text-slate-400 mt-1">Track your interview performance and practice.</p>
        </div>
        <Link
          to="/setup"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-500 text-white text-sm font-medium rounded-xl hover:bg-indigo-600 transition-colors shadow-lg shadow-indigo-500/20 w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          New Interview
        </Link>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 mb-10">
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="glass-card p-6 rounded-2xl">
          <div className="flex items-center gap-4">
            <div className="bg-indigo-500/20 p-3 rounded-xl border border-indigo-500/30">
              <Trophy className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400">Average Score</p>
              <p className="text-2xl font-bold text-white">{avgScore.toFixed(1)}<span className="text-sm text-slate-500 font-normal">/10</span></p>
            </div>
          </div>
        </motion.div>
        
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="glass-card p-6 rounded-2xl">
          <div className="flex items-center gap-4">
            <div className="bg-emerald-500/20 p-3 rounded-xl border border-emerald-500/30">
              <Target className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400">Interviews Completed</p>
              <p className="text-2xl font-bold text-white">{completedSessions.length}</p>
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="glass-card p-6 rounded-2xl sm:col-span-2 md:col-span-1">
          <div className="flex items-center gap-4">
            <div className="bg-rose-500/20 p-3 rounded-xl border border-rose-500/30">
              <Clock className="w-6 h-6 text-rose-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400">Total Practice Time</p>
              <p className="text-2xl font-bold text-white">~{completedSessions.length * 15} <span className="text-sm text-slate-500 font-normal">mins</span></p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Recent Interviews */}
      <div>
        <h2 className="text-xl font-bold text-white mb-4">Recent Interviews</h2>
        
        {loading ? (
          <div className="text-center py-12 text-slate-400">Loading your history...</div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-16 glass-card border-dashed rounded-2xl">
            <div className="bg-slate-800 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ring-1 ring-white/10">
              <Briefcase className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-medium text-white mb-1">No interviews yet</h3>
            <p className="text-slate-400 mb-6">Start your first practice session to see your progress here.</p>
            <Link
              to="/setup"
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 text-slate-200 text-sm font-medium rounded-lg hover:bg-slate-700 transition-colors"
            >
              Start Practice
            </Link>
          </div>
        ) : (
          <div className="glass-card rounded-2xl overflow-hidden">
            <ul className="divide-y divide-white/5">
              {sessions.map((session) => (
                <li key={session.id}>
                  <Link
                    to={session.status === 'completed' ? `/report/${session.id}` : `/interview/${session.id}`}
                    className="block hover:bg-white/5 transition-colors p-4 sm:px-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center border ${
                          session.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                        }`}>
                          {session.status === 'completed' ? <Trophy className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-200 truncate">{session.jobRole}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span className="text-xs text-slate-400">{format(new Date(session.createdAt), 'MMM d, yyyy')}</span>
                            <span className="text-xs text-slate-500 hidden sm:inline">•</span>
                            <span className="text-xs text-slate-400 capitalize">{session.interviewType}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto mt-2 sm:mt-0 pl-14 sm:pl-0">
                        {session.status === 'completed' ? (
                          <div className="text-right">
                            <span className="text-lg font-bold text-white">{session.overallScore?.toFixed(1)}</span>
                            <span className="text-xs text-slate-500 ml-1">/10</span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            In Progress
                          </span>
                        )}
                        <ChevronRight className="w-5 h-5 text-slate-500 hidden sm:block" />
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
