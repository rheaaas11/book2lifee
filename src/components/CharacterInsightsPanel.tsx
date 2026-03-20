import React from 'react';
import { motion } from 'motion/react';
import { Loader2, User, MessageSquare, Brain, Eye } from 'lucide-react';
import { CharacterInsights } from '../services/gemini';

interface Props {
  characterName: string;
  insights: CharacterInsights | null;
  loading: boolean;
}

export const CharacterInsightsPanel: React.FC<Props> = ({ characterName, insights, loading }) => {
  if (loading) {
    return (
      <div className="glass p-8 rounded-3xl flex flex-col items-center justify-center text-center">
        <Loader2 className="w-12 h-12 text-[#f27d26] animate-spin mb-4" />
        <p className="text-white/60">Peering into {characterName}'s mind...</p>
      </div>
    );
  }

  if (!insights) {
    return (
      <div className="glass p-8 rounded-3xl text-center text-white/40">
        <Brain className="w-12 h-12 mx-auto mb-4 opacity-20" />
        <p>Select a character to see their inner thoughts and perspective.</p>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass p-8 rounded-3xl space-y-6"
    >
      <h2 className="text-3xl font-serif italic text-[#f27d26]">{characterName}'s Inner Mind</h2>
      
      <div className="space-y-4">
        <h3 className="text-lg font-mono uppercase tracking-widest text-white/60 flex items-center gap-2">
          <Eye className="w-4 h-4" /> Perspective
        </h3>
        <p className="text-white/80 leading-relaxed font-serif">{insights.perspective}</p>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-mono uppercase tracking-widest text-white/60 flex items-center gap-2">
          <User className="w-4 h-4" /> Emotions
        </h3>
        <div className="flex flex-wrap gap-2">
          {insights.emotions.map((emotion, i) => (
            <span key={i} className="bg-white/5 px-3 py-1 rounded-full text-sm text-white/70">
              {emotion}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-mono uppercase tracking-widest text-white/60 flex items-center gap-2">
          <MessageSquare className="w-4 h-4" /> Key Dialogue
        </h3>
        <ul className="space-y-2">
          {insights.key_dialogue.map((line, i) => (
            <li key={i} className="text-white/70 italic font-serif border-l-2 border-[#f27d26]/30 pl-4">
              "{line}"
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
};
