import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, collection, addDoc, query, where, orderBy, getDocs, updateDoc } from 'firebase/firestore';
import { generateFirstQuestion, evaluateAnswerAndGenerateNextQuestion, generateFinalReport, InterviewContext, Interaction } from '../services/aiService';
import { Mic, MicOff, Send, StopCircle, Loader2, CheckCircle2, AlertCircle, BrainCircuit, User as UserIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function InterviewRoom() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [session, setSession] = useState<any>(null);
  const [history, setHistory] = useState<Interaction[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<string>('');
  const [userAnswer, setUserAnswer] = useState<string>('');
  
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const recognitionRef = useRef<any>(null);
  const [questionCount, setQuestionCount] = useState(0);
  const MAX_QUESTIONS = 5;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [history, currentQuestion, processing]);

  useEffect(() => {
    if (!sessionId || !user) return;

    const loadInterview = async () => {
      try {
        // Load session
        const sessionRef = doc(db, 'sessions', sessionId);
        const sessionSnap = await getDoc(sessionRef);
        if (!sessionSnap.exists()) {
          navigate('/');
          return;
        }
        
        const sessionData = sessionSnap.data();
        if (sessionData.userId !== user.uid) {
          navigate('/');
          return;
        }
        
        if (sessionData.status === 'completed') {
          navigate(`/report/${sessionId}`);
          return;
        }
        
        setSession(sessionData);

        // Load history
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
        setQuestionCount(loadedHistory.length);

        // If no history, generate first question
        if (loadedHistory.length === 0) {
          setProcessing(true);
          try {
            const firstQ = await generateFirstQuestion(sessionData as InterviewContext);
            setCurrentQuestion(firstQ);
          } catch (e) {
            console.error("Failed to generate first question", e);
            setCurrentQuestion("Hello! Could you please introduce yourself and your background?");
          } finally {
            setProcessing(false);
          }
        } else {
          // If history exists, check if the last interaction has an answer
          const lastInteraction = loadedHistory[loadedHistory.length - 1];
          if (!lastInteraction.userAnswer) {
            // We are waiting for an answer to the last question
            setCurrentQuestion(lastInteraction.questionText);
          } else {
            // This shouldn't happen normally unless interrupted, we might need to generate next
            setProcessing(true);
            try {
              const { nextQuestion } = await evaluateAnswerAndGenerateNextQuestion(
                sessionData as InterviewContext,
                loadedHistory.slice(0, -1),
                lastInteraction.questionText,
                lastInteraction.userAnswer,
                loadedHistory.length >= MAX_QUESTIONS
              );
              if (nextQuestion) {
                setCurrentQuestion(nextQuestion);
              } else {
                await endInterview(sessionData, loadedHistory);
              }
            } catch (e) {
              console.error("Failed to generate next question", e);
              setCurrentQuestion("Could you elaborate more on that?");
            } finally {
              setProcessing(false);
            }
          }
        }
        
        setLoading(false);
      } catch (error) {
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, 'sessions/interactions');
      }
    };

    loadInterview();
  }, [sessionId, user, navigate]);

  // Setup Speech Recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      
      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setUserAnswer(prev => prev + ' ' + finalTranscript);
        }
      };
      
      recognition.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsRecording(false);
      };
      
      recognition.onend = () => {
        setIsRecording(false);
      };
      
      recognitionRef.current = recognition;
    }
  }, []);

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    } else {
      setUserAnswer('');
      recognitionRef.current?.start();
      setIsRecording(true);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!userAnswer.trim() || !session || !user || !sessionId) return;
    
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }

    setProcessing(true);
    const isLastQuestion = questionCount >= MAX_QUESTIONS - 1;

    try {
      // Evaluate and get next question
      const { evaluation, nextQuestion } = await evaluateAnswerAndGenerateNextQuestion(
        session as InterviewContext,
        history,
        currentQuestion,
        userAnswer,
        isLastQuestion
      );

      // Save interaction
      const interactionData = {
        sessionId: sessionId || '',
        userId: user.uid,
        questionText: String(currentQuestion || 'Question'),
        userAnswer: String(userAnswer || ''),
        score: Number(evaluation?.score) || 0,
        strengths: String(evaluation?.strengths || ''),
        weaknesses: String(evaluation?.weaknesses || ''),
        improvedAnswer: String(evaluation?.improvedAnswer || ''),
        order: Number(questionCount) || 0,
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'interactions'), interactionData);
      
      const newHistory = [...history, interactionData];
      setHistory(newHistory);
      setQuestionCount(prev => prev + 1);
      setUserAnswer('');

      if (nextQuestion && !isLastQuestion) {
        setCurrentQuestion(nextQuestion);
        setProcessing(false);
      } else {
        await endInterview(session, newHistory);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'interactions');
      setProcessing(false);
    }
  };

  const endInterview = async (sessionData: any, currentHistory: Interaction[]) => {
    setProcessing(true);
    try {
      const report = await generateFinalReport(sessionData as InterviewContext, currentHistory);
      
      const sessionRef = doc(db, 'sessions', sessionId!);
      await updateDoc(sessionRef, {
        status: 'completed',
        overallScore: report.overallScore,
        feedbackSummary: report.feedbackSummary
      });
      
      navigate(`/report/${sessionId}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'sessions');
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-transparent">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
        >
          <Loader2 className="w-12 h-12 text-indigo-400" />
        </motion.div>
        <p className="mt-4 text-slate-400 font-medium">Preparing your interview room...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-transparent">
      {/* Header */}
      <header className="glass-panel border-b border-white/10 px-4 sm:px-6 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center shrink-0 z-10 gap-4 sm:gap-0">
        <div>
          <h1 className="text-lg font-bold text-white">{session?.jobRole} Interview</h1>
          <p className="text-xs text-slate-400">{session?.interviewType} • {session?.personality} Personality</p>
        </div>
        <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
          <div className="text-sm font-medium text-slate-300 bg-slate-800/50 border border-white/10 px-3 py-1 rounded-full">
            Question {questionCount + 1} of {MAX_QUESTIONS}
          </div>
          <button
            onClick={() => endInterview(session, history)}
            disabled={processing}
            className="flex items-center gap-2 px-4 py-2 bg-rose-500/20 border border-rose-500/30 text-rose-400 text-sm font-medium rounded-lg hover:bg-rose-500/30 transition-colors disabled:opacity-50"
          >
            <StopCircle className="w-4 h-4" />
            <span className="hidden sm:inline">End Early</span>
            <span className="sm:hidden">End</span>
          </button>
        </div>
      </header>

      {/* Main Interview Area */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 flex flex-col max-w-4xl mx-auto w-full pb-24 md:pb-6">
        
        {/* History Log */}
        <div className="flex-1 overflow-y-auto space-y-6 sm:space-y-8 mb-6 pb-4 pr-1 sm:pr-2">
          {history.map((interaction, idx) => (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              key={idx} 
              className="space-y-6"
            >
              {/* AI Question */}
              <div className="flex gap-3 sm:gap-4">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0 mt-1 shadow-md shadow-indigo-500/10">
                  <BrainCircuit className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
                </div>
                <div className="flex flex-col gap-1 max-w-[90%] sm:max-w-[85%]">
                  <span className="text-xs font-semibold text-slate-400 ml-1">Alex</span>
                  <div className="glass-card p-4 sm:p-5 rounded-2xl rounded-tl-none shadow-sm">
                    <p className="text-slate-200 leading-relaxed text-sm sm:text-base">{interaction.questionText}</p>
                  </div>
                </div>
              </div>
              
              {/* User Answer */}
              <div className="flex gap-3 sm:gap-4 flex-row-reverse">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center shrink-0 mt-1 shadow-sm">
                  {user?.photoURL ? (
                    <img src={user.photoURL} alt="You" className="w-8 h-8 sm:w-10 sm:h-10 rounded-full" referrerPolicy="no-referrer" />
                  ) : (
                    <UserIcon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                  )}
                </div>
                <div className="flex flex-col gap-1 max-w-[90%] sm:max-w-[85%] items-end">
                  <span className="text-xs font-semibold text-slate-400 mr-1">You</span>
                  <div className="bg-indigo-500/10 border border-indigo-500/20 p-4 sm:p-5 rounded-2xl rounded-tr-none shadow-sm w-full backdrop-blur-sm">
                    <p className="text-slate-200 leading-relaxed text-sm sm:text-base">{interaction.userAnswer}</p>
                    
                    {/* Mini Feedback */}
                    <div className="mt-4 pt-4 border-t border-indigo-500/20 flex flex-col gap-3">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-400 bg-emerald-500/10 w-fit px-3 py-1 rounded-full border border-emerald-500/20">
                        <CheckCircle2 className="w-4 h-4" /> Score: {interaction.score}/10
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300"><span className="font-semibold text-slate-200">Feedback:</span> {interaction.strengths}</p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}

          {/* Current Question */}
          <AnimatePresence mode="wait">
            {!processing && currentQuestion && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="flex gap-3 sm:gap-4"
              >
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-indigo-500 flex items-center justify-center shrink-0 mt-1 shadow-lg shadow-indigo-500/30">
                  <BrainCircuit className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
                <div className="flex flex-col gap-1 max-w-[90%] sm:max-w-[85%]">
                  <span className="text-xs font-semibold text-slate-400 ml-1">Alex</span>
                  <div className="glass-card border-indigo-500/30 p-4 sm:p-6 rounded-2xl rounded-tl-none shadow-md">
                    <p className="text-white leading-relaxed text-base sm:text-lg font-medium">{currentQuestion}</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {processing && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex gap-3 sm:gap-4"
            >
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0 mt-1 shadow-md shadow-indigo-500/10">
                <BrainCircuit className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400 animate-pulse" />
              </div>
              <div className="flex flex-col gap-1 max-w-[90%] sm:max-w-[85%]">
                <span className="text-xs font-semibold text-slate-400 ml-1">Alex</span>
                <div className="glass-card p-4 sm:p-5 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-3 text-slate-400">
                  <span className="flex gap-1.5">
                    <motion.span animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0 }} className="w-2 h-2 bg-indigo-400 rounded-full"></motion.span>
                    <motion.span animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }} className="w-2 h-2 bg-indigo-400 rounded-full"></motion.span>
                    <motion.span animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }} className="w-2 h-2 bg-indigo-400 rounded-full"></motion.span>
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-indigo-400">Alex is analyzing and thinking...</span>
                </div>
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <motion.div 
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="glass-panel rounded-2xl p-3 sm:p-4 shadow-lg shrink-0"
        >
          <div className="relative">
            <textarea
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              disabled={processing}
              placeholder="Type your answer or use the microphone..."
              className="w-full min-h-[100px] sm:min-h-[120px] p-3 sm:p-4 pr-14 sm:pr-16 bg-slate-900/50 border border-white/10 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none text-slate-200 disabled:opacity-50 text-sm sm:text-base placeholder-slate-500"
            />
            
            <div className="absolute bottom-3 sm:bottom-4 right-3 sm:right-4 flex items-center gap-2 sm:gap-3">
              {recognitionRef.current && (
                <button
                  onClick={toggleRecording}
                  disabled={processing}
                  className={`p-2.5 sm:p-3.5 rounded-full transition-all ${
                    isRecording 
                      ? 'bg-rose-500/20 text-rose-400 shadow-[0_0_20px_rgba(225,29,72,0.3)] scale-110 border border-rose-500/30' 
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 border border-white/5'
                  }`}
                  title={isRecording ? "Stop recording" : "Start recording"}
                >
                  {isRecording ? (
                    <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1.5 }}>
                      <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
                    </motion.div>
                  ) : (
                    <MicOff className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </button>
              )}
              
              <button
                onClick={handleSubmitAnswer}
                disabled={processing || !userAnswer.trim()}
                className="p-2.5 sm:p-3.5 bg-indigo-500 text-white rounded-full hover:bg-indigo-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-indigo-500/20 hover:scale-105 active:scale-95"
              >
                <Send className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
          <AnimatePresence>
            {isRecording && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 flex items-center gap-2 text-xs sm:text-sm text-rose-400 font-medium px-2"
              >
                <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-rose-500 animate-pulse"></span>
                Listening... Speak clearly into your microphone.
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
