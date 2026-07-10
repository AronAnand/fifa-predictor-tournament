import React, { useState, useEffect, useMemo } from 'react';
import { Trophy, TrendingUp, Download, Save, Goal, Activity, Sparkles, ChevronDown, ChevronUp, History, Edit2, Trash2, X, Copy } from 'lucide-react';

const INITIAL_PLAYERS = [
  { name: "Aravind", score: 120 },
  { name: "Akhil", score: 85 },
  { name: "Aron", score: 75 },
  { name: "Sijo", score: 75 },
  { name: "Krizz", score: 65 },
  { name: "Lintu", score: 55 },
  { name: "Amin", score: 50 },
  { name: "Anandhu", score: 50 },
  { name: "Nihal", score: 45 },
  { name: "Sanjay", score: 40 },
  { name: "Adarsh", score: 40 },
  { name: "Shifan", score: 30 },
  { name: "Navaneeth", score: 25 },
  { name: "Jobin", score: 10 },
  { name: "Ricky", score: 5 }
];

function App() {
  const [appData, setAppData] = useState(() => {
    const saved = localStorage.getItem('fifa_predictor_data_v2');
    if (saved) return JSON.parse(saved);

    // Migration from v1
    const oldSaved = localStorage.getItem('fifa_predictor_data');
    let baseScores = {};
    INITIAL_PLAYERS.forEach(p => baseScores[p.name] = p.score);
    
    if (oldSaved) {
      try {
         const parsed = JSON.parse(oldSaved);
         if (parsed && parsed.players) {
             parsed.players.forEach(p => baseScores[p.name] = p.score);
         }
      } catch (e) {}
    }

    return { 
      lastUpdated: new Date().toISOString().split('T')[0],
      baseScores, 
      matches: [] 
    };
  });

  // Save to local storage on change
  useEffect(() => {
    localStorage.setItem('fifa_predictor_data_v2', JSON.stringify(appData));
  }, [appData]);

  const [editingMatchId, setEditingMatchId] = useState(null);

  const [matchState, setMatchState] = useState({
    homeTeam: '', awayTeam: '', homeScore: '', awayScore: ''
  });
  const [predictions, setPredictions] = useState({});

  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerScore, setNewPlayerScore] = useState('');
  
  const [showJson, setShowJson] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const calculatePoints = (actualH, actualA, predH, predA) => {
    const h = parseInt(actualH); const a = parseInt(actualA);
    const ph = parseInt(predH); const pa = parseInt(predA);

    if (isNaN(h) || isNaN(a) || isNaN(ph) || isNaN(pa)) return 0;

    let pts = 0;
    const actualOutcome = h > a ? 'home' : (h < a ? 'away' : 'draw');
    const predOutcome = ph > pa ? 'home' : (ph < pa ? 'away' : 'draw');

    if (actualOutcome === predOutcome) pts += 10;
    if (h === ph) pts += 5;
    if (a === pa) pts += 5;
    if ((h - a) === (ph - pa)) pts += 5;
    if (h === ph && a === pa) pts += 5; 

    return pts;
  };

  const players = useMemo(() => {
    const playerTotals = { ...appData.baseScores };
    const playerLastMatch = {};

    Object.keys(playerTotals).forEach(p => playerLastMatch[p] = 0);

    appData.matches.forEach(match => {
      Object.keys(playerTotals).forEach(p => {
        const pred = match.predictions[p];
        if (pred && pred.home !== '' && pred.away !== '') {
            const pts = calculatePoints(match.homeScore, match.awayScore, pred.home, pred.away);
            playerTotals[p] += pts;
            playerLastMatch[p] = pts;
        } else {
            playerLastMatch[p] = 0;
        }
      });
    });

    return Object.keys(playerTotals).map(name => ({
      name,
      score: playerTotals[name],
      lastMatchPoints: playerLastMatch[name]
    })).sort((a, b) => b.score - a.score);
  }, [appData]);

  const mvps = useMemo(() => {
    if (appData.matches.length === 0) return [];
    // Calculate MVP based on the last added match
    const lastMatch = appData.matches[appData.matches.length - 1];
    
    let maxPts = -1;
    let currentMvps = [];

    Object.keys(appData.baseScores).forEach(p => {
        const pred = lastMatch.predictions[p];
        if (pred && pred.home !== '' && pred.away !== '') {
            const pts = calculatePoints(lastMatch.homeScore, lastMatch.awayScore, pred.home, pred.away);
            if (pts > maxPts) {
                maxPts = pts;
                currentMvps = [p];
            } else if (pts === maxPts && pts > 0) {
                currentMvps.push(p);
            }
        }
    });

    if (maxPts > 0) return currentMvps.map(name => ({ name, points: maxPts }));
    return [];
  }, [appData]);

  const liveMatchPoints = useMemo(() => {
    const pts = {};
    Object.keys(appData.baseScores).forEach(p => {
        const pred = predictions[p];
        if (pred && pred.home !== '' && pred.away !== '') {
            pts[p] = calculatePoints(matchState.homeScore, matchState.awayScore, pred.home, pred.away);
        } else {
            pts[p] = 0;
        }
    });
    return pts;
  }, [matchState.homeScore, matchState.awayScore, predictions, appData.baseScores]);

  const handlePredictionChange = (name, field, value) => {
    setPredictions(prev => ({
      ...prev,
      [name]: {
        ...prev[name],
        [field]: value
      }
    }));
  };

  const handleAddPlayer = () => {
    if (!newPlayerName.trim()) return;
    const score = parseInt(newPlayerScore) || 0;
    
    if (Object.keys(appData.baseScores).some(p => p.toLowerCase() === newPlayerName.trim().toLowerCase())) {
      alert("Player already exists!");
      return;
    }

    setAppData(prev => ({
      ...prev,
      baseScores: {
        ...prev.baseScores,
        [newPlayerName.trim()]: score
      }
    }));
    
    setNewPlayerName('');
    setNewPlayerScore('');
  };

  const handleSaveMatch = () => {
    if (matchState.homeScore === '' || matchState.awayScore === '') {
      alert("Please enter actual match score before saving.");
      return;
    }

    setAppData(prev => {
      let newMatches = [...prev.matches];
      
      if (editingMatchId) {
        newMatches = newMatches.map(m => 
          m.id === editingMatchId 
            ? { ...m, ...matchState, predictions } 
            : m
        );
      } else {
        newMatches.push({
          id: Date.now().toString(),
          ...matchState,
          predictions
        });
      }

      return {
        ...prev,
        lastUpdated: new Date().toISOString().split('T')[0],
        matches: newMatches
      };
    });

    handleResetForm();
  };

  const handleResetForm = () => {
    setMatchState({ homeTeam: '', awayTeam: '', homeScore: '', awayScore: '' });
    setPredictions({});
    setEditingMatchId(null);
  };

  const handleEditMatch = (match) => {
    setMatchState({
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      homeScore: match.homeScore,
      awayScore: match.awayScore
    });
    setPredictions(match.predictions);
    setEditingMatchId(match.id);
  };

  const handleDeleteMatch = (id) => {
    if (window.confirm("Are you sure you want to delete this match? This will recalculate everyone's scores.")) {
      setAppData(prev => ({
        ...prev,
        matches: prev.matches.filter(m => m.id !== id),
        lastUpdated: new Date().toISOString().split('T')[0]
      }));
      if (editingMatchId === id) handleResetForm();
    }
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appData, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `fifa_predictor_data_${appData.lastUpdated}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleCopyLeaderboard = () => {
    const simpleLeaderboard = {
      lastUpdated: appData.lastUpdated,
      players: players.map(p => ({ name: p.name, score: p.score }))
    };
    navigator.clipboard.writeText(JSON.stringify(simpleLeaderboard, null, 2))
      .then(() => alert("Leaderboard JSON copied to clipboard!"))
      .catch(err => alert("Failed to copy! " + err));
  };

  return (
    <div className="app-container">
      <div className="header">
        <h1>World Cup Predictor Dashboard</h1>
        <p>Dynamic Admin Panel for Matches & Leaderboard</p>
      </div>

      <div className="dashboard-grid">
        {/* Left Column: Input Form */}
        <div className="glass-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: 0 }}>
              <Goal className="text-accent" /> {editingMatchId ? "Edit Match" : "New Match"}
            </h2>
            {editingMatchId && (
               <button className="btn-outline" onClick={handleResetForm} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                 <X size={14} /> Cancel Edit
               </button>
            )}
          </div>
          
          <div className="match-inputs">
            <div className="team-input-row">
              <input 
                type="text" 
                placeholder="Home Team" 
                value={matchState.homeTeam}
                onChange={e => setMatchState(prev => ({...prev, homeTeam: e.target.value}))}
              />
              <input 
                type="number" 
                placeholder="0" 
                min="0"
                value={matchState.homeScore}
                onChange={e => setMatchState(prev => ({...prev, homeScore: e.target.value}))}
              />
              <span className="vs-badge">VS</span>
              <input 
                type="number" 
                placeholder="0" 
                min="0"
                value={matchState.awayScore}
                onChange={e => setMatchState(prev => ({...prev, awayScore: e.target.value}))}
              />
              <input 
                type="text" 
                placeholder="Away Team" 
                value={matchState.awayTeam}
                onChange={e => setMatchState(prev => ({...prev, awayTeam: e.target.value}))}
              />
            </div>

            <div style={{ marginTop: '20px', background: 'rgba(0,0,0,0.2)', padding: '15px', borderRadius: '12px' }}>
              <h3 className="section-title" style={{ fontSize: '1.1rem', marginBottom: '10px' }}>
                Add New Player
              </h3>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input 
                  type="text" 
                  placeholder="Player Name" 
                  value={newPlayerName}
                  onChange={e => setNewPlayerName(e.target.value)}
                  style={{ flex: 1 }}
                />
                <input 
                  type="number" 
                  placeholder="Base Score (e.g. 0)" 
                  value={newPlayerScore}
                  onChange={e => setNewPlayerScore(e.target.value)}
                  style={{ width: '180px' }}
                />
                <button className="btn-outline" onClick={handleAddPlayer}>Add</button>
              </div>
            </div>

            <div style={{ marginTop: '20px' }}>
              <h3 className="section-title" style={{ fontSize: '1.2rem', marginBottom: '15px' }}>
                <Activity size={20} className="text-accent"/> Player Predictions
              </h3>
              
              <div style={{ maxHeight: '400px', overflowY: 'auto', paddingRight: '10px' }}>
                {Object.keys(appData.baseScores).sort((a,b) => a.localeCompare(b)).map(name => (
                  <div key={name} className="prediction-row">
                    <span className="player-name">{name}</span>
                    <div className="score-inputs">
                      <input 
                        type="number" 
                        placeholder="H" 
                        min="0"
                        value={predictions[name]?.home ?? ''}
                        onChange={e => handlePredictionChange(name, 'home', e.target.value)}
                      />
                      <span>-</span>
                      <input 
                        type="number" 
                        placeholder="A" 
                        min="0"
                        value={predictions[name]?.away ?? ''}
                        onChange={e => handlePredictionChange(name, 'away', e.target.value)}
                      />
                    </div>
                    <div className="points-badge">
                      +{liveMatchPoints[name] || 0} pts
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button className="btn-primary" onClick={handleSaveMatch} style={{ marginTop: '10px' }}>
              <Save size={18} /> {editingMatchId ? "Update Match" : "Save Match Results"}
            </button>
          </div>
        </div>

        {/* Right Column: Leaderboard & History */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 className="section-title" style={{ marginBottom: 0 }}>
                <Trophy className="text-gold" /> Leaderboard
              </h2>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Updated: {appData.lastUpdated}
              </div>
            </div>

            {mvps.length > 0 && !editingMatchId && (
              <div className="mvp-banner">
                <div className="mvp-icon">
                  <Sparkles size={24} />
                </div>
                <div className="mvp-text">
                  <h4>Latest Matchday MVPs</h4>
                  <p>{mvps.map(m => `${m.name} (+${m.points})`).join(', ')}</p>
                </div>
              </div>
            )}

            <div style={{ flex: 1, overflowY: 'auto', marginBottom: '20px', minHeight: '300px' }}>
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th style={{width: '60px'}}>Rank</th>
                    <th>Player</th>
                    <th style={{textAlign: 'right'}}>Total Points</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p, index) => {
                    let rankClass = '';
                    if (index === 0) rankClass = 'rank-1';
                    else if (index === 1) rankClass = 'rank-2';
                    else if (index === 2) rankClass = 'rank-3';

                    return (
                      <tr key={p.name}>
                        <td className={`rank-cell ${rankClass}`}>
                          #{index + 1}
                        </td>
                        <td>
                          <div className="player-cell">
                            {p.name}
                            {p.lastMatchPoints > 0 && (
                              <span className="trend-up">
                                <TrendingUp size={14} /> +{p.lastMatchPoints}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="score-cell">
                          {p.score}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: 'auto', flexWrap: 'wrap' }}>
              <button className="btn-outline" onClick={() => setShowHistory(!showHistory)} style={{ flex: '1 1 calc(50% - 5px)' }}>
                <History size={18} /> {showHistory ? "Hide History" : "Match History"}
              </button>
              <button className="btn-outline" onClick={handleCopyLeaderboard} style={{ flex: '1 1 calc(50% - 5px)' }}>
                 <Copy size={18} /> Copy Leaderboard
              </button>
              <button className="btn-outline" onClick={() => setShowJson(!showJson)} style={{ flex: '1 1 calc(50% - 5px)' }}>
                {showJson ? <ChevronUp size={18} /> : <ChevronDown size={18} />} Full Data JSON
              </button>
              <button className="btn-outline" onClick={handleExport} style={{ flex: '1 1 calc(50% - 5px)' }}>
                <Download size={18} /> Export Backup
              </button>
            </div>

            {showHistory && (
              <div style={{ marginTop: '20px', background: 'rgba(0,0,0,0.2)', padding: '15px', borderRadius: '8px' }}>
                <h3 style={{ marginBottom: '10px', fontSize: '1rem' }}>Match History ({appData.matches.length})</h3>
                {appData.matches.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No matches saved yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '200px', overflowY: 'auto' }}>
                    {[...appData.matches].reverse().map(m => (
                      <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '6px' }}>
                        <div>
                          <strong>{m.homeTeam || 'Home'} {m.homeScore} - {m.awayScore} {m.awayTeam || 'Away'}</strong>
                        </div>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button onClick={() => handleEditMatch(m)} style={{ color: 'var(--accent)' }}><Edit2 size={16}/></button>
                          <button onClick={() => handleDeleteMatch(m.id)} style={{ color: 'var(--danger)' }}><Trash2 size={16}/></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {showJson && (
              <div className="json-output">
                {JSON.stringify(appData, null, 2)}
              </div>
            )}
          </div>
        </div>
      </div>
      
      <div style={{ textAlign: 'center', marginTop: '40px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        <p>Predictions lock automatically as soon as the match kicks off. Points rule: W/D/L: +10 | Home Goals: +5 | Away Goals: +5 | GD: +5 | Exact Score: +5</p>
      </div>
    </div>
  );
}

export default App;
