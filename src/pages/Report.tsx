import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { Interaction } from '../services/aiService';
import { Trophy, ArrowLeft, CheckCircle, XCircle, Lightbulb, Star } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion } from 'motion/react';

export default function Report() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [session, setSession] = useState<any>(null);
  const [history, setHistory] = useState<Interaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId || !user) return;

    const loadReport = async () => {
      try {
        const sessionRef = doc(db, 'sessions', sessionId);
        const sessionSnap = await getDoc(sessionRef);
        
        if (!sessionSnap.exists() || sessionSnap.data().userId !== user.uid) {
          navigate('/');
          return;
        }
        
        setSession(sessionSnap.data());

        const q = query(
          collection(db, 'interactions'),
          where('sessionId', '==', sessionId),
          where('userId', '==', user.uid)
        );
        const historySnap = await getDocs(q);
        const loadedHistory: Interaction[] = [];
        historySnap.forEach(doc => {
          loadedHistory.push(doc.data() as Interaction);
        });
        
        // Sort in memory to avoid requiring a composite index
        loadedHistory.sort((a, b) => (a.order || 0) - (b.order || 0));
        
        setHistory(loadedHistory);
        setLoading(false);
      } catch (error) {
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, 'sessions/interactions');
      }
    };

    loadReport();
  }, [sessionId, user, navigate]);

  if (loading) {
    return <div className="flex h-full items-center justify-center text-slate-400">Loading your report...</div>;
  }

  if (!session) return null;

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto pb-24 md:pb-8">
      <div className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/" className="p-2 glass-card rounded-full hover:bg-white/10 transition-colors shrink-0">
            <ArrowLeft className="w-5 h-5 text-slate-300" />
          </Link>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Interview Report</h1>
            <p className="text-slate-400 mt-1">{session.jobRole} • {session.interviewType}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 glass-card px-5 py-3 rounded-2xl w-full sm:w-auto justify-between sm:justify-start">
          <div className="bg-amber-500/20 p-2 rounded-xl border border-amber-500/30">
            <Trophy className="w-6 h-6 text-amber-400" />
          </div>
          <div className="text-right sm:text-left">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Overall Score</p>
            <p className="text-2xl font-bold text-white leading-none">{session.overallScore?.toFixed(1)}<span className="text-base text-slate-500 font-normal">/10</span></p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Left Column: Summary */}
        <div className="lg:col-span-1 space-y-6">
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="glass-card p-6 rounded-3xl">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Star className="w-5 h-5 text-indigo-400" />
              Alex's Feedback Summary
            </h2>
            <div className="prose prose-sm prose-invert max-w-none text-slate-300">
              <ReactMarkdown>{session.feedbackSummary || 'No summary available.'}</ReactMarkdown>
            </div>
          </motion.div>
          
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="bg-indigo-500/20 border border-indigo-500/30 p-6 rounded-3xl text-white shadow-lg shadow-indigo-500/10">
            <h3 className="text-lg font-bold mb-2 text-indigo-300">Keep Practicing!</h3>
            <p className="text-indigo-200/80 text-sm mb-6">Consistent practice is the key to mastering interviews. Review your weak points and try again.</p>
            <Link to="/setup" className="block w-full text-center px-4 py-2.5 bg-indigo-500 text-white font-medium rounded-xl hover:bg-indigo-600 transition-colors shadow-md shadow-indigo-500/20">
              Start New Interview
            </Link>
          </motion.div>
        </div>

        {/* Right Column: Detailed Breakdown */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-bold text-white mb-4">Question Breakdown</h2>
          
          {history.map((interaction, idx) => (
            <motion.div 
              initial={{ y: 20, opacity: 0 }} 
              animate={{ y: 0, opacity: 1 }} 
              transition={{ delay: 0.1 * (idx + 1) }}
              key={idx} 
              className="glass-card rounded-3xl overflow-hidden"
            >
              <div className="p-4 sm:p-6 border-b border-white/10 bg-slate-900/30">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-4">
                  <h3 className="text-base sm:text-lg font-semibold text-white leading-snug">
                    <span className="text-indigo-400 mr-2">Q{idx + 1}.</span>
                    {interaction.questionText}
                  </h3>
                  <div className="shrink-0 bg-slate-800/50 border border-white/10 px-3 py-1 rounded-lg flex items-center gap-1.5 shadow-sm self-start sm:self-auto">
                    <span className="text-xs font-medium text-slate-400 uppercase">Score</span>
                    <span className="text-sm font-bold text-white">{interaction.score}/10</span>
                  </div>
                </div>
                
                <div className="bg-slate-900/50 p-4 rounded-2xl border border-white/5">
                  <p className="text-sm text-slate-400 font-medium mb-1">Your Answer:</p>
                  <p className="text-slate-200 text-sm leading-relaxed">{interaction.userAnswer}</p>
                </div>
              </div>

              <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-800/20">
                <div>
                  <h4 className="flex items-center gap-2 text-sm font-bold text-emerald-400 mb-2">
                    <CheckCircle className="w-4 h-4" /> Strengths
                  </h4>
                  <p className="text-sm text-slate-300 leading-relaxed">{interaction.strengths}</p>
                </div>
                <div>
                  <h4 className="flex items-center gap-2 text-sm font-bold text-rose-400 mb-2">
                    <XCircle className="w-4 h-4" /> Areas to Improve
                  </h4>
                  <p className="text-sm text-slate-300 leading-relaxed">{interaction.weaknesses}</p>
                </div>
                <div className="md:col-span-2 bg-indigo-500/10 p-4 rounded-2xl border border-indigo-500/20">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-indigo-400 mb-2">
                    <Lightbulb className="w-4 h-4" /> Example of a Better Answer
                  </h4>
                  <p className="text-sm text-slate-300 leading-relaxed italic">"{interaction.improvedAnswer}"</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
