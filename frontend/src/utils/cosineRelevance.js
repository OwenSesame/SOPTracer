/**
 * On-Device Privacy-Preserving Cosine Similarity Engine for Vocational Programs
 * 
 * PRIVACY GUARANTEE:
 * - 100% client-side execution in the browser.
 * - Zero personal data collected, stored on servers, or transmitted over the network.
 * - History is stored strictly in the visitor's local browser (localStorage).
 * - Visitors can clear their exploration footprint with one click.
 */

const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'as', 'at',
  'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'during', 'each',
  'for', 'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him',
  'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'me', 'more', 'most',
  'my', 'myself', 'no', 'nor', 'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our',
  'ours', 'ourselves', 'out', 'over', 'own', 'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that',
  'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those', 'through',
  'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while',
  'who', 'whom', 'why', 'with', 'would', 'you', 'your', 'yours', 'yourself', 'yourselves'
]);

/**
 * Tokenize and normalize text into clean keywords
 */
const tokenize = (text = '') => {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(token => token.length > 2 && !STOP_WORDS.has(token));
};

/**
 * Build a weighted term-frequency vector for a program
 */
export const buildProgramVector = (program) => {
  const vector = {};

  const addTokens = (tokens, weight = 1.0) => {
    tokens.forEach(tok => {
      vector[tok] = (vector[tok] || 0) + weight;
    });
  };

  // 1. Program Category (High weight for domain alignment)
  if (program.category) addTokens(tokenize(program.category), 3.0);
  if (program.categoryLabel) addTokens(tokenize(program.categoryLabel), 2.5);

  // 2. Workshop & Facility Environment
  if (program.workshopType) addTokens(tokenize(program.workshopType), 2.0);

  // 3. Hands-on Tools & Equipment (Key vocational competency signal)
  if (Array.isArray(program.toolsEquipment)) {
    program.toolsEquipment.forEach(tool => addTokens(tokenize(tool), 2.0));
  }

  // 4. Career Outcomes (Skill pathway alignment)
  if (Array.isArray(program.careerOutcomes)) {
    program.careerOutcomes.forEach(career => addTokens(tokenize(career), 1.8));
  }

  // 5. Syllabus and Expectations
  if (Array.isArray(program.whatToExpect)) {
    program.whatToExpect.forEach(exp => addTokens(tokenize(exp), 1.2));
  }

  // 6. Name and Brief Overview
  if (program.name) addTokens(tokenize(program.name), 2.5);
  if (program.brief) addTokens(tokenize(program.brief), 1.0);
  if (program.details) addTokens(tokenize(program.details), 0.8);

  return vector;
};

/**
 * Calculate Cosine Similarity between two term-frequency vectors
 * Range: [0.0, 1.0]
 */
export const computeCosineSimilarity = (vecA, vecB) => {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, valA] of Object.entries(vecA)) {
    normA += valA * valA;
    if (vecB[term]) {
      dotProduct += valA * vecB[term];
    }
  }

  for (const valB of Object.values(vecB)) {
    normB += valB * valB;
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

const STORAGE_KEY = 'sop_user_explored_programs';

/**
 * Retrieve user's recently explored programs from localStorage
 */
export const getExploredPrograms = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/**
 * Record a program view in localStorage (FIFO with max 6 recent explorations)
 */
export const recordProgramExploration = (programName) => {
  if (!programName) return [];
  try {
    const current = getExploredPrograms().filter(item => item.name !== programName);
    const updated = [
      { name: programName, timestamp: Date.now() },
      ...current
    ].slice(0, 6);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.warn('Could not save exploration to localStorage', err);
    return [];
  }
};

/**
 * Clear local exploration history
 */
export const clearExplorationHistory = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('Could not clear exploration history', err);
  }
};

/**
 * Rank a list of programs using Cosine Similarity against the user's explored interests.
 * 
 * If user has no history, returns standard programs with 0 match.
 */
export const rankProgramsByCurriculumRelevance = (programs = [], exploredList = []) => {
  if (!exploredList || exploredList.length === 0) {
    return programs.map(p => ({
      ...p,
      similarityScore: 0,
      matchPercentage: 0,
      isRecentlyViewed: false
    }));
  }

  // Pre-calculate program vectors
  const programVectorMap = new Map();
  programs.forEach(p => {
    programVectorMap.set(p.name.trim().toUpperCase(), buildProgramVector(p));
  });

  // Construct combined user interest vector with recency weights (1.0 for latest, 0.7, 0.5, etc.)
  const userInterestVector = {};
  exploredList.forEach((item, idx) => {
    const recencyWeight = Math.max(1.0 - (idx * 0.15), 0.35);
    const pVector = programVectorMap.get(item.name.trim().toUpperCase());
    if (pVector) {
      for (const [term, weight] of Object.entries(pVector)) {
        userInterestVector[term] = (userInterestVector[term] || 0) + (weight * recencyWeight);
      }
    }
  });

  const exploredNamesSet = new Set(exploredList.map(e => e.name.trim().toUpperCase()));
  const latestViewedName = exploredList[0]?.name.trim().toUpperCase();

  // Score each program against user interest profile
  const scored = programs.map(prog => {
    const progNormName = prog.name.trim().toUpperCase();
    const pVec = programVectorMap.get(progNormName) || buildProgramVector(prog);
    const rawSim = computeCosineSimilarity(userInterestVector, pVec);

    // Boost exact recently viewed item to show direct connection
    const isDirectMatch = progNormName === latestViewedName;
    const isRecentlyViewed = exploredNamesSet.has(progNormName);

    // Normalize to an intuitive percentage (scaled between 40% - 98% for meaningful UI feedback)
    let displayPercent = Math.min(Math.round(rawSim * 100 * 1.15), 98);
    if (isDirectMatch) displayPercent = 100;

    return {
      ...prog,
      similarityScore: rawSim,
      matchPercentage: displayPercent,
      isRecentlyViewed,
      isLatestViewed: isDirectMatch
    };
  });

  // Sort by similarity score descending; secondary sort by name
  return scored.sort((a, b) => {
    if (b.similarityScore !== a.similarityScore) {
      return b.similarityScore - a.similarityScore;
    }
    return a.name.localeCompare(b.name);
  });
};

/**
 * Extract all searchable corpus text for a program
 */
export const buildProgramCorpus = (prog) => {
  const parts = [
    prog.name || '',
    prog.category || '',
    prog.categoryLabel || '',
    prog.defaultTesdaCert || '',
    prog.brief || '',
    prog.details || '',
    prog.workshopType || '',
    Array.isArray(prog.whatToExpect) ? prog.whatToExpect.join(' ') : '',
    Array.isArray(prog.toolsEquipment) ? prog.toolsEquipment.join(' ') : '',
    Array.isArray(prog.careerOutcomes) ? prog.careerOutcomes.join(' ') : ''
  ];
  return parts.join(' ').toLowerCase();
};

/**
 * Highly adaptive search with prefix, sub-word, and Cosine Similarity relevance.
 * Guarantees that halved words and typing mid-word (like "codi", "prog", "wel", "aut", "bak")
 * smoothly pick up and output matching results!
 */
export const searchProgramsWithRelevance = (programs = [], query = '') => {
  if (!query || !query.trim()) {
    return [...programs].sort((a, b) => a.name.trim().localeCompare(b.name.trim()));
  }

  const cleanQuery = query.trim().toLowerCase();
  const queryTerms = cleanQuery.split(/[\s-]+/).filter(Boolean);

  if (queryTerms.length === 0) {
    return [...programs].sort((a, b) => a.name.trim().localeCompare(b.name.trim()));
  }

  // Pre-calculate program vectors for cosine relevance
  const programVectorMap = new Map();
  programs.forEach(p => {
    programVectorMap.set(p.name.trim().toUpperCase(), buildProgramVector(p));
  });

  const scored = [];

  for (const prog of programs) {
    const progNormName = prog.name.trim().toUpperCase();
    const pVec = programVectorMap.get(progNormName) || buildProgramVector(prog);
    const corpus = buildProgramCorpus(prog);
    const corpusWords = corpus.split(/[^a-z0-9]+/).filter(Boolean);
    const nameLower = (prog.name || '').toLowerCase();
    const nameWords = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
    const categoryLower = (prog.categoryLabel || '').toLowerCase();
    const certLower = (prog.defaultTesdaCert || '').toLowerCase();
    const toolsLower = Array.isArray(prog.toolsEquipment) ? prog.toolsEquipment.join(' ').toLowerCase() : '';
    const briefLower = (prog.brief || '').toLowerCase();
    const expectLower = Array.isArray(prog.whatToExpect) ? prog.whatToExpect.join(' ').toLowerCase() : '';
    const careerLower = Array.isArray(prog.careerOutcomes) ? prog.careerOutcomes.join(' ').toLowerCase() : '';

    let score = 0;
    let matchCount = 0;

    for (const term of queryTerms) {
      let termMatched = false;

      // 1. Program Name prefix or substring match (Highest priority)
      if (nameLower.includes(term)) {
        score += 90;
        termMatched = true;
      }
      if (nameWords.some(w => w.startsWith(term))) {
        score += 70;
        termMatched = true;
      }

      // 2. Syllabus & What To Expect (e.g. "coding" for "codi")
      if (expectLower.includes(term)) {
        score += 50;
        termMatched = true;
      }

      // 3. Tools & Lab Equipment (e.g. "vs code", "lathe", "welder")
      if (toolsLower.includes(term)) {
        score += 45;
        termMatched = true;
      }

      // 4. Career outcomes (e.g. "developer", "technician")
      if (careerLower.includes(term)) {
        score += 40;
        termMatched = true;
      }

      // 5. Category or Certificate
      if (categoryLower.includes(term) || certLower.includes(term)) {
        score += 35;
        termMatched = true;
      }

      // 6. Brief or Details
      if (briefLower.includes(term) || corpus.includes(term)) {
        score += 30;
        termMatched = true;
      }

      // 7. Word-level prefix check anywhere in corpus (Matches halved words like "codi" -> "coding")
      const prefixHit = corpusWords.find(w => w.startsWith(term));
      if (prefixHit) {
        score += 35;
        termMatched = true;
      }

      // 8. Reverse prefix check (e.g. user typed "programmings" -> matches "programming")
      const reversePrefixHit = corpusWords.find(w => w.length >= 4 && term.startsWith(w));
      if (reversePrefixHit) {
        score += 25;
        termMatched = true;
      }

      if (termMatched) matchCount++;
    }

    // Prefix-Aware Cosine Similarity Vector Boost
    const qVec = {};
    for (const term of queryTerms) {
      qVec[term] = 1.0;
      for (const vecTerm of Object.keys(pVec)) {
        if (vecTerm.startsWith(term) || term.startsWith(vecTerm)) {
          const ratio = Math.min(term.length, vecTerm.length) / Math.max(term.length, vecTerm.length);
          qVec[vecTerm] = Math.max(qVec[vecTerm] || 0, ratio);
        }
      }
    }

    const cosSim = computeCosineSimilarity(qVec, pVec);
    score += (cosSim * 15.0);

    // If any term matched or cosine similarity > 0.08
    if (matchCount > 0 || score > 15 || cosSim > 0.08) {
      scored.push({
        ...prog,
        searchScore: score,
        matchCount,
        cosineScore: cosSim
      });
    }
  }

  // Sort by searchScore descending; secondary by name A-Z
  return scored.sort((a, b) => {
    if (b.searchScore !== a.searchScore) {
      return b.searchScore - a.searchScore;
    }
    return a.name.localeCompare(b.name);
  });
};


