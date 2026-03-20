import React from 'react';
import { motion } from 'motion/react';
import { Music, Play, Info } from 'lucide-react';
import { SoundtrackPlaylist } from '../services/gemini';

interface SoundtrackProps {
  playlists: SoundtrackPlaylist[];
}

export const Soundtrack: React.FC<SoundtrackProps> = ({ playlists }) => {
  return (
    <div className="space-y-12">
      {playlists.map((playlist, idx) => {
        const isCinematic = playlist.mode === 'Cinematic Score';
        const isCharacter = playlist.mode === 'Character Playlist';
        
        const groupedSongs = isCinematic 
          ? playlist.songs.reduce((acc, song) => {
              const phase = song.phase || 'Opening atmosphere';
              if (!acc[phase]) acc[phase] = [];
              acc[phase].push(song);
              return acc;
            }, {} as Record<string, typeof playlist.songs>)
          : isCharacter
          ? playlist.songs.reduce((acc, song) => {
              const character = song.character || 'Unknown';
              if (!acc[character]) acc[character] = [];
              acc[character].push(song);
              return acc;
            }, {} as Record<string, typeof playlist.songs>)
          : null;

        return (
          <motion.section
            key={playlist.mode}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="glass rounded-3xl p-8 border border-white/10"
          >
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 rounded-2xl bg-[#f27d26]/20 flex items-center justify-center">
                <Music className="w-6 h-6 text-[#f27d26]" />
              </div>
              <h2 className="text-3xl font-serif italic text-white">{playlist.mode}</h2>
            </div>
            
            {(isCinematic || isCharacter) && groupedSongs ? (
              <div className="space-y-8">
                {Object.keys(groupedSongs).map(group => (
                  <div key={group}>
                    <h3 className="text-lg font-mono uppercase tracking-widest text-[#f27d26] mb-4">{group}</h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      {groupedSongs[group].map((song, i) => (
                        <a 
                          href={song.youtubeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          key={i} 
                          className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors group cursor-pointer"
                        >
                          <div className="w-12 h-12 rounded-lg bg-black/40 flex items-center justify-center text-white/50 group-hover:text-[#f27d26]">
                            <Play className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{song.title}</p>
                            <p className="text-sm text-white/50 truncate">{song.artist}</p>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity" title={song.reason}>
                            <Info className="w-5 h-5 text-white/30" />
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {playlist.songs.map((song, i) => (
                  <a 
                    href={song.youtubeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    key={i} 
                    className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors group cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-lg bg-black/40 flex items-center justify-center text-white/50 group-hover:text-[#f27d26]">
                      <Play className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{song.title}</p>
                      <p className="text-sm text-white/50 truncate">{song.artist}</p>
                    </div>
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity" title={song.reason}>
                      <Info className="w-5 h-5 text-white/30" />
                    </div>
                  </a>
                ))}
              </div>
            )}
          </motion.section>
        );
      })}
    </div>
  );
};
