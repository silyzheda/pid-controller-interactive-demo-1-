import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, BrainCircuit, X, Activity } from 'lucide-react';
import PIDVisualizer from './components/PIDVisualizer';
import { SystemState, PIDParams, stepSimulation } from './utils/math';
import { explainPIDConfig } from './services/geminiService';

const App: React.FC = () => {
  // --- State ---
  // PID Parameters
  const [kp, setKp] = useState(2.0);
  const [ki, setKi] = useState(0.1);
  const [kd, setKd] = useState(1.0);
  const [target, setTarget] = useState(5.0);

  // Simulation State
  const [isPlaying, setIsPlaying] = useState(false);
  const [systemState, setSystemState] = useState<SystemState>({
    position: 0,
    velocity: 0,
    integral: 0,
    lastError: 0,
  });
  const [history, setHistory] = useState<{ time: number; target: number; current: number; output: number }[]>([]);
  const timeRef = useRef(0);
  
  // AI
  const [showExplanation, setShowExplanation] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string>("");
  const [isExplaining, setIsExplaining] = useState(false);

  // --- Refs for Loop ---
  const requestRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  // --- Simulation Loop ---
  const animate = useCallback((time: number) => {
    if (lastTimeRef.current !== undefined) {
      // Limit dt for stability if frame drops
      const deltaTime = Math.min((time - lastTimeRef.current) / 1000, 0.1); 
      
      if (deltaTime > 0) {
        setSystemState(prev => {
           const result = stepSimulation(
             prev,
             { kp, ki, kd, target },
             deltaTime
           );
           
           timeRef.current += deltaTime;
           
           // Update history (throttle visual updates slightly if needed, but per-frame is smooth)
           setHistory(h => {
             const newHistory = [...h, {
               time: timeRef.current,
               target: target,
               current: result.newState.position,
               output: result.controlOutput
             }];
             // Keep last 15 seconds
             return newHistory.filter(d => d.time > timeRef.current - 15);
           });

           return result.newState;
        });
      }
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  }, [kp, ki, kd, target]);

  useEffect(() => {
    if (isPlaying) {
      requestRef.current = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(requestRef.current);
      lastTimeRef.current = 0; // Reset last time so next start doesn't have huge dt
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [isPlaying, animate]);

  // Reset helper
  const handleReset = () => {
    setIsPlaying(false);
    setSystemState({ position: 0, velocity: 0, integral: 0, lastError: 0 });
    timeRef.current = 0;
    setHistory([]);
    lastTimeRef.current = 0;
  };

  const handleAskAI = async () => {
    setIsPlaying(false);
    setIsExplaining(true);
    setShowExplanation(true);
    setAiExplanation("AI 正在分析您的 PID 参数...");

    // Basic heuristic analysis to send to AI
    const recentHistory = history.slice(-50);
    let overshoot = false;
    let oscillation = false;
    let steadyStateError = 0;

    if (recentHistory.length > 10) {
      const maxPos = Math.max(...recentHistory.map(d => d.current));
      overshoot = maxPos > target * 1.05;
      
      // Check for zero crossings of error to guess oscillation
      let crossings = 0;
      for(let i=1; i<recentHistory.length; i++) {
        const e1 = recentHistory[i-1].target - recentHistory[i-1].current;
        const e2 = recentHistory[i].target - recentHistory[i].current;
        if (Math.sign(e1) !== Math.sign(e2)) crossings++;
      }
      oscillation = crossings > 2;
      steadyStateError = target - recentHistory[recentHistory.length - 1].current;
    }

    const text = await explainPIDConfig(kp, ki, kd, { overshoot, oscillation, settled: true, steadyStateError });
    setAiExplanation(text);
    setIsExplaining(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 md:p-8 max-w-7xl mx-auto bg-slate-50">
      
      {/* Header */}
      <header className="w-full mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
            <Activity className="text-indigo-600" />
            PID Controller
            <span className="text-slate-400 text-xl font-light">Simulation</span>
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Adjust gains to control the position of the blue block.
          </p>
        </div>
        <div className="flex gap-2">
           <button 
            onClick={handleAskAI}
            disabled={isExplaining || history.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-lg shadow-md hover:shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <BrainCircuit size={18} />
            {isExplaining ? 'Analyzing...' : 'AI Explain'}
          </button>
        </div>
      </header>

      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: Controls */}
        <div className="lg:col-span-3 flex flex-col gap-6 order-2 lg:order-1">
          <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
            <h3 className="font-semibold text-slate-700 mb-4 flex items-center gap-2">
              Parameters
            </h3>
            
            <div className="space-y-6">
              {/* Kp */}
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-slate-600">Proportional (Kp)</span>
                  <span className="bg-indigo-100 text-indigo-700 px-2 rounded text-xs py-0.5">{kp.toFixed(1)}</span>
                </div>
                <input 
                  type="range" min="0" max="10" step="0.1" 
                  value={kp} onChange={e => setKp(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <p className="text-xs text-slate-400 mt-1">Reaction to current error</p>
              </div>

              {/* Ki */}
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-slate-600">Integral (Ki)</span>
                  <span className="bg-indigo-100 text-indigo-700 px-2 rounded text-xs py-0.5">{ki.toFixed(2)}</span>
                </div>
                <input 
                  type="range" min="0" max="2" step="0.01" 
                  value={ki} onChange={e => setKi(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <p className="text-xs text-slate-400 mt-1">Correction of past errors</p>
              </div>

              {/* Kd */}
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-slate-600">Derivative (Kd)</span>
                  <span className="bg-indigo-100 text-indigo-700 px-2 rounded text-xs py-0.5">{kd.toFixed(1)}</span>
                </div>
                <input 
                  type="range" min="0" max="5" step="0.1" 
                  value={kd} onChange={e => setKd(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <p className="text-xs text-slate-400 mt-1">Prediction of future error</p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                 <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-slate-600">Target Position</span>
                  <span className="text-emerald-600 font-bold">{target.toFixed(1)}</span>
                </div>
                 <input 
                  type="range" min="0" max="10" step="0.5" 
                  value={target} onChange={e => setTarget(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Control Actions */}
          <div className="flex gap-2">
            <button 
              onClick={() => setIsPlaying(!isPlaying)}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold shadow-sm transition-all ${
                isPlaying 
                ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' 
                : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md'
              }`}
            >
              {isPlaying ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Start</>}
            </button>
            <button 
              onClick={handleReset}
              className="px-4 py-3 bg-white text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm"
              title="Reset"
            >
              <RotateCcw size={18} />
            </button>
          </div>
        </div>

        {/* Right: Visualizer */}
        <div className="lg:col-span-9 order-1 lg:order-2 h-[500px]">
           <PIDVisualizer 
              data={history}
              currentPosition={systemState.position}
              targetPosition={target}
              width={800} // This will be responsive via CSS but D3 needs numbers, container handles scaling
              height={500}
           />
        </div>

      </div>

      {/* Explanation Modal */}
      {showExplanation && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="bg-indigo-600 p-4 flex justify-between items-center text-white">
               <div className="flex items-center gap-2">
                 <BrainCircuit size={20} className="text-indigo-200" />
                 <h3 className="font-semibold">PID Analysis</h3>
               </div>
               <button onClick={() => setShowExplanation(false)} className="text-indigo-200 hover:text-white">
                 <X size={20} />
               </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto">
               <div className="prose prose-sm prose-indigo max-w-none text-slate-600">
                 {aiExplanation ? (
                   <div dangerouslySetInnerHTML={{ __html: aiExplanation.replace(/\n/g, '<br/>') }} />
                 ) : (
                   <div className="flex flex-col items-center justify-center py-8 space-y-4">
                     <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                     <p className="text-slate-400">Consulting Professor PID...</p>
                   </div>
                 )}
               </div>
            </div>
            <div className="bg-slate-50 p-3 text-xs text-center text-slate-400">
               Based on real-time simulation data
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default App;