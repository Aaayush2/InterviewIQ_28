import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

export interface InterviewContext {
  jobRole: string;
  jobDescription: string;
  experienceLevel: string;
  interviewType: string;
  personality: string;
}

export interface Interaction {
  questionText: string;
  userAnswer?: string;
  score?: number;
  strengths?: string;
  weaknesses?: string;
  improvedAnswer?: string;
  order?: number;
}

export async function generateFirstQuestion(context: InterviewContext): Promise<string> {
  try {
    const prompt = `
You are an expert ${context.personality} interviewer conducting a ${context.interviewType} interview for a ${context.experienceLevel} ${context.jobRole}.
Job Description: ${context.jobDescription || 'Not provided'}

Generate the very first interview question to ask the candidate. 
Keep it conversational, professional, and directly related to the role.
Do not include any greetings or pleasantries, just the question itself.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: 'Your name is Alex, an expert AI interviewer. Be concise and direct.',
        temperature: 0.7,
      }
    });

    return response.text?.trim() || 'Could you please introduce yourself and your background?';
  } catch (error) {
    console.error("Error generating first question:", error);
    return 'Could you please introduce yourself and your background?';
  }
}

export async function evaluateAnswerAndGenerateNextQuestion(
  context: InterviewContext,
  history: Interaction[],
  currentQuestion: string,
  userAnswer: string,
  isLastQuestion: boolean
): Promise<{
  evaluation: { score: number; strengths: string; weaknesses: string; improvedAnswer: string };
  nextQuestion: string | null;
}> {
  try {
    const historyText = history.map((h, i) => `Q${i+1}: ${h.questionText}\nA${i+1}: ${h.userAnswer}`).join('\n\n');
    
    const prompt = `
You are an expert ${context.personality} interviewer conducting a ${context.interviewType} interview for a ${context.experienceLevel} ${context.jobRole}.
Job Description: ${context.jobDescription || 'Not provided'}

Interview History:
${historyText}

Current Question: ${currentQuestion}
Candidate's Answer: ${userAnswer}

Task 1: Evaluate the candidate's answer. Provide a score out of 10, strengths, weaknesses, and an example of a better answer.
Task 2: ${isLastQuestion ? 'The interview is over. Do not generate a next question.' : 'Generate the next question. If the candidate\'s answer was poor or incomplete, ask a follow-up question to dig deeper. Otherwise, move on to a new relevant topic.'}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: 'Your name is Alex, an expert AI interviewer and evaluator.',
        temperature: 0.7,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            evaluation: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.NUMBER, description: 'Score from 0 to 10' },
                strengths: { type: Type.STRING, description: 'What the candidate did well' },
                weaknesses: { type: Type.STRING, description: 'Areas for improvement' },
                improvedAnswer: { type: Type.STRING, description: 'An example of a perfect answer' }
              },
              required: ['score', 'strengths', 'weaknesses', 'improvedAnswer']
            },
            nextQuestion: { type: Type.STRING, description: 'The next question to ask, or null if the interview is over' }
          },
          required: ['evaluation']
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    return {
      evaluation: result.evaluation || { score: 5, strengths: "Good effort.", weaknesses: "Could be more detailed.", improvedAnswer: "A more detailed answer." },
      nextQuestion: result.nextQuestion || null
    };
  } catch (error) {
    console.error("Error evaluating answer:", error);
    return {
      evaluation: { score: 5, strengths: "Good effort.", weaknesses: "Could be more detailed.", improvedAnswer: "A more detailed answer." },
      nextQuestion: isLastQuestion ? null : "Could you elaborate on your previous experience?"
    };
  }
}

export async function generateFinalReport(
  context: InterviewContext,
  history: Interaction[]
): Promise<{ overallScore: number; feedbackSummary: string }> {
  try {
    const historyText = history.map((h, i) => `Q${i+1}: ${h.questionText}\nA${i+1}: ${h.userAnswer}\nScore: ${h.score}`).join('\n\n');
    
    const prompt = `
You are an expert interviewer. Review the entire interview transcript and provide a final evaluation.

Role: ${context.jobRole} (${context.experienceLevel})
Type: ${context.interviewType}

Transcript:
${historyText}

Provide an overall score (0-10) and a comprehensive feedback summary (2-3 paragraphs) highlighting overall strengths, major knowledge gaps, and recommended learning topics.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: 'Your name is Alex, an expert AI interviewer evaluator.',
        temperature: 0.5,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.NUMBER, description: 'Overall score from 0 to 10' },
            feedbackSummary: { type: Type.STRING, description: 'Comprehensive feedback summary in markdown format' }
          },
          required: ['overallScore', 'feedbackSummary']
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    return {
      overallScore: result.overallScore || 0,
      feedbackSummary: result.feedbackSummary || 'No feedback generated.'
    };
  } catch (error) {
    console.error("Error generating final report:", error);
    return {
      overallScore: 5,
      feedbackSummary: "There was an error generating the final report. Please review your answers manually."
    };
  }
}
