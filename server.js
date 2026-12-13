require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cloudinary = require('cloudinary').v2;
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const axios = require('axios');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update((process.env.CLOUDINARY_API_SECRET || 'tune4me-private') + ':session').digest('hex');
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function signSessionToken(username) {
    const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    return `${payload}.${sig}`;
}

function verifySessionToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    try {
        if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (!data.u || !data.exp || Date.now() > data.exp) return null;
        if (!usersDB[data.u]) return null;
        return data.u;
    } catch (e) {
        return null;
    }
}

function requireAuth(req, res, next) {
    const auth = req.headers['authorization'] || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const username = verifySessionToken(token);
    if (!username) {
        return res.status(401).json({ success: false, error: 'Unauthorized. Please sign in.' });
    }
    req.authUser = username;
    next();
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, ''), {
  setHeaders: (res, filePath) => {
    if (/\.(html|js|css)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const CACHE_FILE = path.join(__dirname, 'cache.json');
const USERS_FILE = path.join(__dirname, 'users.json');
const MAPPINGS_FILE = path.join(__dirname, 'metadata_mappings.json');

let metadataCache = {};
if (fs.existsSync(CACHE_FILE)) {
    try { metadataCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) {}
}

let usersDB = {};
if (fs.existsSync(USERS_FILE)) {
    try { usersDB = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); } catch (e) {}
}

let metadataMappings = { actors: {}, composers: {} };
if (fs.existsSync(MAPPINGS_FILE)) {
    try { metadataMappings = JSON.parse(fs.readFileSync(MAPPINGS_FILE, 'utf8')); } catch (e) {}
}

function saveCache() { fs.writeFileSync(CACHE_FILE, JSON.stringify(metadataCache, null, 2)); }
function saveUsers() { fs.writeFileSync(USERS_FILE, JSON.stringify(usersDB, null, 2)); }

async function fetchOnlineMetadata(query) {
    if (metadataCache[query]) return metadataCache[query];

    const apiQuery = query
        .replace(/lyric(s)?|video|hq|hd|remix|official|full|original/gi, '')
        .replace(/masstamilan\.fm|masstamilan\.io|isaimini|starmusiq/gi, '')
        .replace(/[-_][a-zA-Z0-9]{6,10}$/i, '')
        .replace(/[-_]/g, ' ')
        .trim();

    try {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(apiQuery + ' Tamil')}&entity=musicTrack&limit=1`;
        const response = await axios.get(url, { timeout: 5000 });
        if (response.data.results && response.data.results.length > 0) {
            const track = response.data.results[0];
            const data = {
                title: track.trackName,
                artist: track.artistName,
                album: track.collectionName,
                thumbnail: track.artworkUrl100 ? track.artworkUrl100.replace('100x100bb', '1000x1000bb') : 'assets/album_art.png',
                genre: track.primaryGenreName
            };
            metadataCache[query] = data;
            saveCache();
            return data;
        }
    } catch (e) {}

    return null;
}

// --- AUTH ENDPOINTS ---
app.post('/api/login', (req, res) => {
    const rawUser = req.body && typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = req.body && typeof req.body.password === 'string' ? req.body.password.trim() : '';
    const user = usersDB[rawUser];
    if (!user || !password) return res.status(401).json({ success: false, error: "Invalid credentials" });
    const isHashed = typeof user.password === 'string' && user.password.startsWith('$2');
    const isMatch = isHashed ? bcrypt.compareSync(password, user.password) : false;
    if (!isMatch) return res.status(401).json({ success: false, error: "Invalid credentials" });
    const token = signSessionToken(rawUser);
    res.json({ success: true, user: { username: rawUser, token, likedSongs: user.likedSongs || [] } });
});

app.post('/api/sync-likes', requireAuth, (req, res) => {
    const { likedSongs } = req.body || {};
    const username = req.authUser;
    if (usersDB[username] && Array.isArray(likedSongs)) {
        usersDB[username].likedSongs = likedSongs;
        saveUsers();
        res.json({ success: true });
    } else {
        res.status(400).json({ success: false });
    }
});

// --- MUSIC ENDPOINTS ---
app.get('/api/songs', requireAuth, async (req, res) => {

  try {
    let allResources = [];
    let nextCursor = null;
    do {
      const response = await cloudinary.api.resources({ resource_type: 'video', max_results: 500, context: true, next_cursor: nextCursor });
      allResources = allResources.concat(response.resources);
      nextCursor = response.next_cursor;
    } while (nextCursor);

    const cleanMetaText = (str) => {
      if (!str) return '';
      return str
        .replace(/\s*[-|]\s*(MassTamilan|PenduJatt|Isaimini|Starmusiq)\.[a-z]+/gi, '')
        .replace(/\s*-\.[a-z]{2,4}$/gi, '')
        .replace(/\s*(MassTamilan|PenduJatt|Friendstamilmp3)(\.[a-z]+)?/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    };

    // Load excluded song IDs and Mass & Kuthu category IDs from excluded_songs.json
    let EXCLUDED_IDS = new Set();
    let MASS_KUTHU_IDS = new Set();
    try {
      const exPath = path.join(__dirname, 'excluded_songs.json');
      if (fs.existsSync(exPath)) {
        const exData = JSON.parse(fs.readFileSync(exPath, 'utf8'));
        [...(exData.low_bitrate || []), ...(exData.non_melody_mass_kuthu || [])].forEach(id => EXCLUDED_IDS.add(id));
        (exData.mass_kuthu_category || []).forEach(id => MASS_KUTHU_IDS.add(id));
      }
    } catch (e) {}

    const rawSongs = await Promise.all(allResources
      .filter(file => !file.public_id.startsWith('samples/') && !EXCLUDED_IDS.has(file.public_id))
      .map(async file => {
        const cleanName = file.public_id.split('/').pop().replace(/\.[^/.]+$/, "").replace(/[_-]/g, ' ').replace(/\s*(MassTamilan|PenduJatt).*/gi, '').replace(/\s+[a-z0-9]{6}$/i, '').trim();
        
        // Priority 1: Cloudinary Context (Populated via smart-sync / movie poster sync)
        let title = cleanMetaText(file.context?.custom?.title) || cleanName;
        let movie = cleanMetaText(file.context?.custom?.movie) || 'Unknown Movie';
        let artist = cleanMetaText(file.context?.custom?.artist) || 'Unknown Artist';
        let genre = cleanMetaText(file.context?.custom?.genre) || 'Tamil Film';
        if (/^\.[a-z]{2,4}/i.test(genre)) genre = 'Tamil Film';
        let thumbnail = file.context?.custom?.thumbnail || 'assets/album_art.png';
        let musicDirector = cleanMetaText(file.context?.custom?.musicDirector) || 'Unknown Composer';
        let contextActor = cleanMetaText(file.context?.custom?.actor) || '';
        let contextMood = cleanMetaText(file.context?.custom?.mood) || '';

        // Priority 2: Online Lookup (Only if context is missing)
        if (movie === 'Unknown Movie' || artist === 'Unknown Artist') {
            const online = await fetchOnlineMetadata(cleanName);
            if (online) {
                title = title === cleanName ? online.title : title;
                artist = artist === 'Unknown Artist' ? online.artist : artist;
                movie = movie === 'Unknown Movie' ? online.album : movie;
                thumbnail = thumbnail === 'assets/album_art.png' ? online.thumbnail : thumbnail;
                genre = online.genre || genre;
            }
        }

        // Apply Dynamic Actor/Composer Mappings
        let actorList = contextActor ? contextActor.split(',').map(a => a.trim()).filter(Boolean) : [];
        const mLower = movie.toLowerCase();
        const tLower = title.toLowerCase();
        const aLower = artist.toLowerCase();

        for (const [actorName, movies] of Object.entries(metadataMappings.actors)) {
            if (movies.some(m => {
                const search = m.toLowerCase();
                return m.length <= 3 ? new RegExp(`\\b${search}\\b`, 'i').test(mLower + ' ' + tLower) : (mLower.includes(search) || tLower.includes(search));
            })) {
                if (!actorList.includes(actorName)) actorList.push(actorName);
            }
        }

        if (musicDirector === 'Unknown Composer') {
            for (const [composerName, movies] of Object.entries(metadataMappings.composers)) {
                if (movies.some(m => mLower.includes(m.toLowerCase()))) {
                    musicDirector = composerName;
                    break;
                }
            }
        }

        // Smart Vibes, Drive Modes & Retro Sub-Genre Classification
        const isMassKuthu = MASS_KUTHU_IDS.has(file.public_id);
        let mood = isMassKuthu ? 'Mass & Kuthu' : (contextMood || '');
        const gLower = genre.toLowerCase();
        const isRetro = gLower.includes('retro') || gLower.includes('classic') ||
            actorList.some(a => ['MGR', 'Sivaji Ganesan', 'Gemini Ganesan'].includes(a)) ||
            ['m. s. viswanathan', 'viswanathan-ramamoorthy', 'k. v. mahadevan', 'a. m. rajah', 'g. ramanathan'].includes(musicDirector.toLowerCase());

        if (!mood) {
            if (gLower.includes('dance') || gLower.includes('electronic') || gLower.includes('hip-hop') ||
                /(verithanam|mass|theme|kacheri|kummi|arjunar|villu|meenakumari|aaluma|doluma|achacho|monica|vaathi|petta|hukum|naa ready|beast|dandanakka|appadi|podu|ottagathai|aattama|raakkamma|varadhappa|pattathu)/i.test(tLower)) {
                mood = 'Workout';
            } else if (gLower.includes('classical') || gLower.includes('focus') || gLower.includes('devotional') ||
                /(paattum|nalanthana|marainthirunthu|olimayamana|koduthathellam|irandu manam|deivam|saravana|rhythm|nadhiye|kaattrae|thendralai|roja|new life)/i.test(tLower)) {
                mood = 'Focus';
            } else if (/(dailamo|pulla|adada|mazhai|yethi|hasili|ale ale|singari|suthi|chudithar|excuse me|akhila|akila|atho antha|love birds|oho endhan|kumari pennin|pachai kili|lilly|andru vanthathum|mella nada|valayapatti|palaanadhu|aathadi|kaadhal vandhaal)/i.test(tLower)) {
                mood = 'Driving';
            } else {
                mood = 'Chill';
            }
        }

        // Classic Tamil Sub-Genre for Retro songs
        let retroGenre = '';
        if (isRetro) {
            if (/(paattum naane|marainthirunthu|nalanthana|saravana poigaiyil)/i.test(tLower)) {
                retroGenre = 'Classical & Devotional';
            } else if (/(koduthathellam|olimayamana|irandu manam|yaarukkaga|itho enthan deivam)/i.test(tLower)) {
                retroGenre = 'Philosophical & Sad';
            } else if (/(raakkamma|pattathu rani|varadhappa)/i.test(tLower)) {
                retroGenre = 'Retro Dance';
            } else if (/(atho antha|pachai kili|lilly|andru vanthathum|love birds|kumari pennin|oho endhan|mella nada|ammamma|pandiyan|aasaiyila)/i.test(tLower)) {
                retroGenre = 'Peppy & Feel-Good';
            } else {
                retroGenre = 'Old Melodies';
            }
        }

        // Drive Time-of-Day & Mood Vibes
        const vibes = [mood];
        const addVibe = (v) => { if (!vibes.includes(v)) vibes.push(v); };

        if (isMassKuthu) {
            // Keep Mass & Kuthu cleanly segregated from Chill/Night/Solo melodies
            addVibe('Workout');
            addVibe('Afternoon Drive');
        } else {
            if (isRetro && !vibes.includes('Retro Classics')) {
                vibes.unshift('Retro Classics');
            }

            // Morning Drive: fresh, classical, uplifting, breezy, devotional, sunrise melodies
            if (retroGenre === 'Classical & Devotional' ||
                /(paattum|olimayamana|atho antha|saravana|kaalangalil|inbam pongum|pachai kili|andru vanthathum|poongkaatru|itho enthan|kaattrae|nadhiye|thendralai|enna solla|adada|mazhai|thuli thuli|roja|poovukkul|chudithar|vaaranam|munbe|pachai nirame|new life|venmathi)/i.test(tLower)) {
                addVibe('Morning Drive');
            }

            // Afternoon Drive: peppy, energetic, feel-good beats
            if (mood === 'Workout' || mood === 'Driving' || retroGenre === 'Peppy & Feel-Good' || retroGenre === 'Retro Dance' ||
                /(dailamo|pulla|yethi|hasili|ale ale|singari|suthi|akhila|akila|palaanadhu|aathadi|aattama)/i.test(tLower)) {
                addVibe('Afternoon Drive');
            }

            // Night Drive: romantic, moonlight, smooth, atmospheric melodies
            if (retroGenre === 'Old Melodies' || mood === 'Chill' ||
                /(nilavu|vennila|rajavin paarvai|naan paarthathile|paattu paadava|paartha gnabagam|mayakkamenna|poojaikku|andha nilavathan|chittu kuruvi|unnai ondru|neeyum naanuma|oruvar meethu|intha punnagai|neethan enakku|poonthenil|nee paartha|kannazhaga|anbe en anbe|en kadhal|poongatre|naani koni|kaal mulaitha|nenjangootil|aval varuvala|onnavitta|kurukku|ennake|pavazha|kadhal)/i.test(tLower)) {
                addVibe('Night Drive');
            }

            // Solo Drive: philosophical, soulful, introspective, emotional, deep melodies
            if (retroGenre === 'Philosophical & Sad' || mood === 'Focus' ||
                /(koduthathellam|irandu manam|yaarukkaga|olimayamana|marainthirunthu|nalanthana|vetti veru|rasave unnai|rasave unna|rasathi|arumbagi|paattu paadava|poongkaatru|kaadhal yen|kadhalukku|nee paartha|en kadhal|thendralai|roja|anbe en anbe|enna solla|unnai ondru|paartha gnabagam)/i.test(tLower)) {
                addVibe('Solo Drive');
            }
        }

        return {
            id: file.public_id,
            title,
            artist,
            movie,
            musicDirector,
            actors: actorList.join(', '),
            url: file.secure_url,
            thumbnail,
            mood,
            vibes,
            retroGenre,
            genre,
            isRetro,
            isMassKuthu
        };
      }));

    // Deduplicate safety net by normalized title + movie (preferring entries with custom thumbnails)
    const seen = new Map();
    for (const song of rawSongs) {
        const key = `${song.title.toLowerCase().replace(/[^a-z0-9]/g, '')}__${song.movie.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
        const existing = seen.get(key);
        if (!existing || (existing.thumbnail === 'assets/album_art.png' && song.thumbnail !== 'assets/album_art.png')) {
            seen.set(key, song);
        }
    }
    const songs = Array.from(seen.values());

    res.json({ success: true, songs });
  } catch (error) {
    res.status(500).json({ success: false });
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
