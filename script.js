// --- Service Worker Registration ---
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('ServiceWorker registered'))
        .catch(err => console.log('ServiceWorker error: ', err));
    });
}

// DOM Elements
const audio = document.getElementById('audio-player');
const bottomPlayBtn = document.getElementById('bottom-play-btn');
const progressBarBg = document.getElementById('progress-bar-bg');
const progressBarFill = document.getElementById('progress-bar-fill');
const currentTimeEl = document.querySelector('.current-time');
const totalTimeEl = document.querySelector('.total-time');
const volumeBarBg = document.getElementById('volume-bar-bg');
const volumeBarFill = document.getElementById('volume-bar-fill');

const bottomTitle = document.getElementById('bottom-title');
const bottomArtist = document.getElementById('bottom-artist');
const bottomAlbumArt = document.getElementById('bottom-album-art');

const dynamicContent = document.getElementById('dynamic-content');
const loadingIndicator = document.getElementById('loading-indicator');
const searchContainer = document.getElementById('search-container');
const searchInput = document.getElementById('search-input');
const searchContainerMobile = document.getElementById('search-container-mobile');
const searchInputMobile = document.getElementById('search-input-mobile');

// Queue Elements
const queuePanel = document.getElementById('queue-panel');
const queueList = document.getElementById('queue-list');
const btnQueueToggle = document.getElementById('btn-queue');
const btnCloseQueue = document.getElementById('close-queue-btn');

// Nav Items
const navHome = document.getElementById('nav-home');
const navSearch = document.getElementById('nav-search');
const navLibrary = document.getElementById('nav-library');
const navFavorites = document.getElementById('nav-favorites');
const navRetro = document.getElementById('nav-retro');
const navMorningDrive = document.getElementById('nav-morning-drive');
const navAfternoonDrive = document.getElementById('nav-afternoon-drive');
const navNightDrive = document.getElementById('nav-night-drive');
const navSoloDrive = document.getElementById('nav-solo-drive');
const navChill = document.getElementById('nav-chill');
const navMassKuthu = document.getElementById('nav-mass-kuthu');
const navWorkout = document.getElementById('nav-workout');
const navFocus = document.getElementById('nav-focus');
const btnLogout = document.getElementById('btn-logout');

// Mobile Nav DOM
const mNavHome = document.getElementById('m-nav-home');
const mNavSearch = document.getElementById('m-nav-search');
const mNavLibrary = document.getElementById('m-nav-library');
const mNavPlaylists = document.getElementById('m-nav-playlists');
const mBtnLogout = document.getElementById('m-btn-logout');

// Mobile Drawer DOM
const mobileDrawerOverlay = document.getElementById('mobile-drawer-overlay');
const mobilePlaylistsDrawer = document.getElementById('mobile-playlists-drawer');
const mobileDrawerClose = document.getElementById('mobile-drawer-close');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');

// Mobile Inline Search
const mobileSearchInline = document.getElementById('mobile-search-inline');
const searchInputInline = document.getElementById('search-input-inline');


// Controls
const btnShuffle = document.getElementById('btn-shuffle');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnRepeat = document.getElementById('btn-repeat');
const btnLike = document.getElementById('btn-like');
const btnMute = document.getElementById('btn-mute');

// Full Player Mobile DOM
const fullPlayerOverlay = document.getElementById('full-player');
const fpCloseBtn = document.getElementById('fp-close');
const fpArt = document.getElementById('fp-art');
const fpTitle = document.getElementById('fp-title');
const fpArtist = document.getElementById('fp-artist');
const fpPlayPauseBtn = document.getElementById('fp-play-pause');
const fpPrevBtn = document.getElementById('fp-prev');
const fpNextBtn = document.getElementById('fp-next');
const fpShuffleBtn = document.getElementById('fp-shuffle');
const fpRepeatBtn = document.getElementById('fp-repeat');
const fpProgressFill = document.getElementById('fp-progress-fill');
const fpCurrentTimeEl = document.getElementById('fp-current-time');
const fpTotalTimeEl = document.getElementById('fp-total-time');
const fpCarModeBtn = document.getElementById('fp-car-mode-btn');

// Car Mode DOM
const carModeOverlay = document.getElementById('car-mode-overlay');
const carModeExitBtn = document.getElementById('car-mode-exit');
const carArt = document.getElementById('car-art');
const carTitle = document.getElementById('car-title');
const carArtist = document.getElementById('car-artist');
const carPlayBtn = document.getElementById('car-play');
const carPrevBtn = document.getElementById('car-prev');
const carNextBtn = document.getElementById('car-next');
const carShuffleBtn = document.getElementById('car-shuffle');
const carRepeatBtn = document.getElementById('car-repeat');
const carProgressFill = document.getElementById('car-progress-fill');
const carProgressBg = document.getElementById('car-progress-bg');
const carCurrentEl = document.getElementById('car-current');
const carTotalEl = document.getElementById('car-total');

const nowPlayingContainer = document.querySelector('.now-playing');

// State Variables
let isPlaying = false;
let allSongs = [];
let currentPlaylist = [];
let currentIndex = -1;
let currentSongId = null;

let isShuffle = false;
let repeatMode = 0; 
let isMuted = false;
let previousVolume = 1.0;
let isQueueOpen = false;

// Library Segregation State
let libraryTab = 'vibes'; // 'vibes' | 'artists'
let selectedVibeFilter = 'All';
let selectedEraFilter = 'all'; // 'all' | 'retro' | 'modern'
let selectedRetroGenre = 'All';
let selectedArtistCategory = 'actors'; // 'actors' | 'singers' | 'composers'
let selectedArtistName = 'All';

// Auth Variables
let currentUser = null; 

const STORAGE_STATE = 'tuneit_playback_state';
const STORAGE_USER = 'tuneit_user';

// Auth DOM
const authModal = document.getElementById('auth-modal');
const authForm = document.getElementById('auth-form');
const appContainer = document.querySelector('.app-container');
const authTitle = document.getElementById('auth-title');
const authError = document.getElementById('auth-error');
const userProfileBtn = document.getElementById('user-profile-btn');

let downloadedSongIds = [];

// --- Avatar Update ---
function updateAvatar() {
    if(currentUser) {
        userProfileBtn.innerHTML = `<span style="font-weight:700; font-size:16px; color:white;">${currentUser.username.charAt(0).toUpperCase()}</span>`;
        userProfileBtn.classList.add('logged-in');
    } else {
        userProfileBtn.innerHTML = `<i data-lucide="user"></i>`;
        userProfileBtn.classList.remove('logged-in');
        lucide.createIcons();
    }
}

// --- Initialization ---
async function init() {
    lucide.createIcons();
    
    // Check Auto Sign-in
    const savedUser = localStorage.getItem(STORAGE_USER);
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        updateAvatar(); // Fix: Call updateAvatar to show initials
        appContainer.style.display = 'flex'; 
        authModal.style.display = 'none';
        loadAppData();
    } else {
        appContainer.style.display = 'none';
        authModal.style.display = 'flex';
    }
}

async function loadAppData() {
    await fetchSongs();
    await initDownloads();
    restorePlaybackState();
    updateControlStyles();

    if (!document.querySelector('.nav-item.active, .nav-item-sub.active')) {
        navHome.click();
    } else {
        reRenderCurrentView();
    }
}

async function initDownloads() {
    if(!('caches' in window)) return;
    const cache = await caches.open('tuneit-offline-songs');
    const keys = await cache.keys();
    const urls = keys.map(req => req.url);
    downloadedSongIds = allSongs.filter(s => urls.includes(s.url)).map(s => s.id);
}

async function fetchSongs() {
    const user = currentUser || JSON.parse(localStorage.getItem(STORAGE_USER));
    if (!user || !user.token) {
        currentUser = null;
        localStorage.removeItem(STORAGE_USER);
        updateAvatar();
        appContainer.style.display = 'none';
        authModal.style.display = 'flex';
        return;
    }

    try {
        const response = await fetch('/api/songs', {
            headers: {
                'Authorization': `Bearer ${user.token}`
            }
        });
        if (response.status === 401) {
            currentUser = null;
            localStorage.removeItem(STORAGE_USER);
            updateAvatar();
            appContainer.style.display = 'none';
            authModal.style.display = 'flex';
            return;
        }
        const data = await response.json();
        
        if(data.success) {
            allSongs = data.songs;
            loadingIndicator.style.display = 'none';
        } else {
            loadingIndicator.innerHTML = `<p style="color: #ef4444;">Error loading songs: ${data.error || 'Server error'}</p>`;
        }
    } catch (error) {
        console.error("Error fetching songs:", error);
        loadingIndicator.innerHTML = `<p style="color: #ef4444;">Network error while loading songs.</p>`;
    }
}

// --- Auth System ---
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('auth-username').value;
    const password = document.getElementById('auth-password').value;
    
    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({username, password})
        });
        const data = await res.json();
        if(data.success) {
            currentUser = data.user;
            localStorage.setItem(STORAGE_USER, JSON.stringify(currentUser));
            updateAvatar();
            appContainer.style.display = 'flex';
            authModal.style.display = 'none';
            
            // Now load the app data
            loadingIndicator.style.display = 'block';
            await loadAppData();
        } else {
            authError.textContent = data.error;
            authError.style.display = 'block';
        }
    } catch (err) {
        authError.textContent = "Server error";
        authError.style.display = 'block';
    }
});

// Explicit Logout Action
function performLogout() {
    if(confirm("Are you sure you want to log out?")) {
        // Clear User State
        currentUser = null;
        localStorage.removeItem(STORAGE_USER);
        updateAvatar();
        
        // Stop Audio
        audio.pause();
        isPlaying = false;
        updatePlayIcons('play');
        
        // Clear UI and show login wall
        dynamicContent.innerHTML = '';
        allSongs = [];
        currentPlaylist = [];
        appContainer.style.display = 'none';
        authModal.style.display = 'flex';
        
        // Reset form
        document.getElementById('auth-username').value = '';
        document.getElementById('auth-password').value = '';
    }
}

btnLogout.addEventListener('click', (e) => {
    e.preventDefault();
    performLogout();
});

userProfileBtn.addEventListener('click', () => {
    if(currentUser) {
        performLogout();
    }
});

async function syncLikes() {
    if(!currentUser || !currentUser.token) return;
    try {
        await fetch('/api/sync-likes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentUser.token}`
            },
            body: JSON.stringify({ likedSongs: currentUser.likedSongs })
        });
    } catch (e) {}
}

function getLikedSongs() {
    return currentUser ? currentUser.likedSongs : [];
}

// --- Persistence ---
function savePlaybackState() {
    if(!currentSongId) return;
    const state = {
        songId: currentSongId,
        playlistIds: currentPlaylist.map(s => s.id),
        currentTime: audio.currentTime,
        isShuffle: isShuffle,
        repeatMode: repeatMode
    };
    localStorage.setItem(STORAGE_STATE, JSON.stringify(state));
}

function restorePlaybackState() {
    const saved = localStorage.getItem(STORAGE_STATE);
    if (!saved) return;
    try {
        const state = JSON.parse(saved);
        isShuffle = state.isShuffle || false;
        repeatMode = state.repeatMode || 0;
        
        if (state.playlistIds && state.playlistIds.length > 0) {
            currentPlaylist = state.playlistIds.map(id => allSongs.find(s => s.id === id)).filter(Boolean);
        }

        if (state.songId && currentPlaylist.length > 0) {
            const song = allSongs.find(s => s.id === state.songId);
            if (song) {
                currentIndex = currentPlaylist.findIndex(s => s.id === song.id);
                currentSongId = song.id;
                
                audio.src = song.url;
                audio.currentTime = state.currentTime || 0;
                
                bottomTitle.textContent = song.title;
                bottomArtist.textContent = song.artist;
                bottomAlbumArt.src = song.thumbnail;
                
                updateLikeIcon();
                setupMediaSession(song);
            }
        }
    } catch (e) {}
}

// --- Audio Visualizer & Battery Saver ---
const canvas = document.getElementById('visualizer');
const ctx = canvas ? canvas.getContext('2d') : null;
const btnVisualizerToggle = document.getElementById('btn-visualizer-toggle');

const isMobileDevice = () => window.innerWidth <= 1024 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

let audioCtx, analyser, source;
// Off by default on mobile/Android so the OS uses low-power hardware audio offload
let isVisualizerEnabled = !isMobileDevice();
let animationId = null;
let cachedVisGradient = null;
let isDrivingMode = false;

function stopVisualizerLoop() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }
    if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function startVisualizerLoop() {
    if (!isVisualizerEnabled || isDrivingMode || document.hidden || !isPlaying || !analyser || !ctx) return;
    if (animationId !== null) return;
    animationId = requestAnimationFrame(drawVisualizer);
}

function initVisualizer() {
    if (isMobileDevice() && !isVisualizerEnabled) return;
    if (audioCtx || !canvas || !ctx) return;
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        source = audioCtx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
        analyser.fftSize = 128; // Lighter FFT size for lower CPU usage
        
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
        startVisualizerLoop();
    } catch (e) {
        console.error("AudioContext blocked or failed", e);
    }
}

function resizeCanvas() {
    if (!canvas || !canvas.parentElement) return;
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    if (ctx) {
        cachedVisGradient = ctx.createLinearGradient(0, canvas.height, 0, 0);
        cachedVisGradient.addColorStop(0, 'rgba(59, 130, 246, 0.4)');
        cachedVisGradient.addColorStop(1, 'rgba(139, 92, 246, 0.95)');
    }
}

function drawVisualizer() {
    animationId = null;
    if (!isVisualizerEnabled || isDrivingMode || document.hidden || !isPlaying || !analyser || !ctx) {
        if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
    }

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = cachedVisGradient || '#60a5fa';
    
    const barWidth = (canvas.width / bufferLength) * 2.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
        const barHeight = dataArray[i] / 4;
        ctx.beginPath();
        ctx.roundRect(x, canvas.height - barHeight - 5, barWidth - 2, barHeight + 5, 4);
        ctx.fill();
        x += barWidth;
    }
    
    animationId = requestAnimationFrame(drawVisualizer);
}

if (btnVisualizerToggle) {
    btnVisualizerToggle.innerHTML = `<i data-lucide="activity" style="color: ${isVisualizerEnabled ? 'var(--accent)' : 'var(--text-muted)'};"></i>`;
    btnVisualizerToggle.addEventListener('click', () => {
        isVisualizerEnabled = !isVisualizerEnabled;
        if (isVisualizerEnabled) {
            btnVisualizerToggle.innerHTML = '<i data-lucide="activity" style="color: var(--accent);"></i>';
            if (!audioCtx && isPlaying) initVisualizer();
            else startVisualizerLoop();
        } else {
            btnVisualizerToggle.innerHTML = '<i data-lucide="activity" style="color: var(--text-muted);"></i>';
            stopVisualizerLoop();
        }
        lucide.createIcons({ root: btnVisualizerToggle });
    });
}

document.addEventListener('visibilitychange', () => {
    const shapes = document.querySelectorAll('.bg-shape');
    if (document.hidden) {
        shapes.forEach(s => s.classList.add('paused'));
        stopVisualizerLoop();
        savePlaybackState();
    } else {
        if (!isDrivingMode) shapes.forEach(s => s.classList.remove('paused'));
        startVisualizerLoop();
    }
});


// --- Navigation Handlers ---
function updateNavUI(activeId) {
    document.querySelectorAll('.nav-item, .nav-item-sub, .mobile-nav-item').forEach(el => el.classList.remove('active'));
    const activeEl = document.getElementById(activeId);
    if(activeEl) activeEl.classList.add('active');
    
    // Also update mobile nav sync
    if(activeId === 'nav-library') mNavLibrary.classList.add('active');

    // Handle Mobile Search Visibility
    if (activeId === 'nav-search' && window.innerWidth <= 768) {
        searchContainerMobile.style.display = 'flex';
    } else {
        searchContainerMobile.style.display = 'none';
    }
}

function clearActiveNav() {
    document.querySelectorAll('.nav-item, .nav-item-sub').forEach(el => el.classList.remove('active'));
    searchContainer.style.display = 'none';
}

navHome.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navHome.classList.add('active'); updateNavUI('nav-home'); renderHomeView(); });
navSearch.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navSearch.classList.add('active'); updateNavUI('nav-search'); searchContainer.style.display = 'flex'; searchInput.value = ''; searchInput.focus(); renderSearchView(''); });
navLibrary.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navLibrary.classList.add('active'); updateNavUI('nav-library'); renderLibraryView(); });
navFavorites.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navFavorites.classList.add('active'); renderFavoritesView(); });
if (navRetro) navRetro.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navRetro.classList.add('active'); selectedRetroGenre = 'All'; renderSmartMoodView('Retro Classics'); });
if (navMorningDrive) navMorningDrive.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navMorningDrive.classList.add('active'); renderSmartMoodView('Morning Drive'); });
if (navAfternoonDrive) navAfternoonDrive.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navAfternoonDrive.classList.add('active'); renderSmartMoodView('Afternoon Drive'); });
if (navNightDrive) navNightDrive.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navNightDrive.classList.add('active'); renderSmartMoodView('Night Drive'); });
if (navSoloDrive) navSoloDrive.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navSoloDrive.classList.add('active'); renderSmartMoodView('Solo Drive'); });
navChill.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navChill.classList.add('active'); renderSmartMoodView('Chill'); });
if (navMassKuthu) navMassKuthu.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navMassKuthu.classList.add('active'); renderSmartMoodView('Mass & Kuthu'); });
navWorkout.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navWorkout.classList.add('active'); renderSmartMoodView('Workout'); });
navFocus.addEventListener('click', (e) => { e.preventDefault(); clearActiveNav(); navFocus.classList.add('active'); renderSmartMoodView('Focus'); });

searchInput.addEventListener('input', (e) => { 
    updateClearButtonVisibility(e.target.value);
    renderSearchView(e.target.value); 
});
searchInputMobile.addEventListener('input', (e) => { 
    renderSearchView(e.target.value); 
});

function updateClearButtonVisibility(query) {
    let clearBtn = document.getElementById('search-clear-btn');
    if (!clearBtn) {
        clearBtn = document.createElement('button');
        clearBtn.id = 'search-clear-btn';
        clearBtn.innerHTML = '<i data-lucide="x"></i>';
        clearBtn.className = 'search-clear-btn';
        searchInput.parentElement.appendChild(clearBtn);
        lucide.createIcons({root: searchInput.parentElement});
        
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            updateClearButtonVisibility('');
            renderSearchView('');
            searchInput.focus();
        });
    }
    clearBtn.style.display = query.length > 0 ? 'flex' : 'none';
}

// --- Segregation Helpers ---
const VIBE_CONFIG = [
    { key: 'Morning Drive', label: 'Morning Drive', icon: 'sunrise', gradient: 'linear-gradient(135deg, #f59e0b, #ea580c)', desc: 'Fresh, breezy & uplifting starts' },
    { key: 'Afternoon Drive', label: 'Afternoon Drive', icon: 'sun', gradient: 'linear-gradient(135deg, #10b981, #047857)', desc: 'Peppy, energetic & feel-good beats' },
    { key: 'Night Drive', label: 'Night Drive', icon: 'moon', gradient: 'linear-gradient(135deg, #4f46e5, #1e1b4b)', desc: 'Smooth moonlight & romantic cruise' },
    { key: 'Solo Drive', label: 'Solo Drive', icon: 'headphones', gradient: 'linear-gradient(135deg, #7c3aed, #4c1d95)', desc: 'Soulful, philosophical & deep lyrics' },
    { key: 'Retro Classics', label: 'Retro Classics', icon: 'disc-3', gradient: 'linear-gradient(135deg, #d97706, #92400e)', desc: 'MGR, Sivaji & Gemini golden era' },
    { key: 'Chill', label: 'Chill Vibes', icon: 'cloud', gradient: 'linear-gradient(135deg, #0ea5e9, #0369a1)', desc: 'Soothing melodies & romance' },
    { key: 'Mass & Kuthu', label: 'Mass & Kuthu', icon: 'flame', gradient: 'linear-gradient(135deg, #ef4444, #991b1b)', desc: 'High-voltage dance & kuthu hits' },
    { key: 'Workout', label: 'Workout Mix', icon: 'zap', gradient: 'linear-gradient(135deg, #f97316, #c2410c)', desc: 'High energy & mass beats' },
    { key: 'Focus', label: 'Focus', icon: 'brain', gradient: 'linear-gradient(135deg, #8b5cf6, #5b21b6)', desc: 'Classical, soulful & calm' }
];

const RETRO_GENRES = [
    'Old Melodies',
    'Peppy & Feel-Good',
    'Philosophical & Sad',
    'Classical & Devotional',
    'Retro Dance'
];

function songMatchesVibe(song, vibe) {
    if (vibe === 'All') return true;
    if (Array.isArray(song.vibes) && song.vibes.includes(vibe)) return true;
    return song.mood === vibe;
}

function songMatchesEra(song, era) {
    if (era === 'retro') return !!song.isRetro;
    if (era === 'modern') return !song.isRetro;
    return true;
}

function normalizeSingerName(raw) {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    const low = cleaned.toLowerCase();
    if (/t\.?\s*m\.?\s*soundar/i.test(low)) return 'T. M. Soundararajan';
    if (/p\.?\s*sus?heela/i.test(low)) return 'P. Susheela';
    if (/s\.?\s*janaki/i.test(low)) return 'S. Janaki';
    if (/p\.?\s*b\.?\s*sreenivas/i.test(low)) return 'P. B. Sreenivas';
    if (/a\.?\s*m\.?\s*rajah/i.test(low)) return 'A. M. Rajah';
    if (/s\.?\s*p\.?\s*b|balasubrahmanyam/i.test(low)) return 'S. P. Balasubrahmanyam';
    if (/unnikrishnan/i.test(low)) return 'P. Unnikrishnan';
    if (/chith?ra/i.test(low) && !/sivaraman/i.test(low)) return 'K. S. Chithra';
    if (/swetha|shweta/i.test(low) && /mohan/i.test(low)) return 'Shweta Mohan';
    if (/l\.?\s*r\.?\s*eswari/i.test(low)) return 'L. R. Eswari';
    return cleaned;
}

function getArtistBuckets(category) {
    const buckets = {};
    const add = (name, song) => {
        if (!name || name === 'Unknown Artist' || name === 'Unknown Composer') return;
        if (!buckets[name]) buckets[name] = [];
        if (!buckets[name].some(s => s.id === song.id)) buckets[name].push(song);
    };

    allSongs.forEach(song => {
        if (category === 'actors') {
            if (song.actors) {
                song.actors.split(',').map(a => a.trim()).filter(Boolean).forEach(a => add(a, song));
            }
        } else if (category === 'composers') {
            if (song.musicDirector && song.musicDirector !== 'Unknown Composer') {
                add(song.musicDirector, song);
            }
        } else {
            // singers
            (song.artist || '')
                .split(/,|&|\band\b|\bfeat\.?\b/i)
                .map(s => normalizeSingerName(s))
                .filter(s => s.length > 1)
                .forEach(s => add(s, song));
        }
    });
    return buckets;
}

function openLibraryWithFilter({ tab, vibe, artistCategory, artistName }) {
    if (tab) libraryTab = tab;
    if (vibe !== undefined) selectedVibeFilter = vibe;
    if (artistCategory !== undefined) selectedArtistCategory = artistCategory;
    if (artistName !== undefined) selectedArtistName = artistName;
    clearActiveNav();
    navLibrary.classList.add('active');
    updateNavUI('nav-library');
    renderLibraryView();
}

// --- Render Functions ---
function renderHomeView() {
    dynamicContent.innerHTML = '';
    if(allSongs.length === 0) return;

    const mainHeader = document.createElement('div');
    mainHeader.className = 'view-header';
    mainHeader.innerHTML = `
        <h1>Home</h1>
        <button class="play-all-btn primary" id="global-play-home">
            <i data-lucide="play-circle"></i> Play All
        </button>
    `;
    dynamicContent.appendChild(mainHeader);
    
    document.getElementById('global-play-home').addEventListener('click', () => {
        currentPlaylist = allSongs;
        playSong(allSongs[0].id);
    });

    // Quick Browse by Vibes Strip
    const vibesWrap = document.createElement('section');
    vibesWrap.className = 'section compact-section';
    vibesWrap.innerHTML = `
        <div class="section-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <h2 class="section-title" style="margin-bottom:0;">Browse by Vibes</h2>
            <button class="text-link-btn" id="home-all-vibes-btn">Explore in Library →</button>
        </div>
        <div class="vibe-cards-grid" id="home-vibe-cards"></div>
    `;
    const vibeGrid = vibesWrap.querySelector('#home-vibe-cards');
    VIBE_CONFIG.forEach(v => {
        const count = allSongs.filter(s => songMatchesVibe(s, v.key)).length;
        if (count === 0) return;
        const card = document.createElement('button');
        card.className = 'vibe-quick-card';
        card.style.background = v.gradient;
        card.innerHTML = `
            <div class="vibe-quick-top">
                <i data-lucide="${v.icon}"></i>
                <span class="vibe-count-badge">${count} songs</span>
            </div>
            <div class="vibe-quick-title">${v.label}</div>
            <div class="vibe-quick-desc">${v.desc}</div>
        `;
        card.addEventListener('click', () => openLibraryWithFilter({ tab: 'vibes', vibe: v.key }));
        vibeGrid.appendChild(card);
    });
    vibesWrap.querySelector('#home-all-vibes-btn').addEventListener('click', () => {
        openLibraryWithFilter({ tab: 'vibes', vibe: 'All' });
    });
    dynamicContent.appendChild(vibesWrap);

    // Quick Browse by Featured Artists / Legends
    const actorBuckets = getArtistBuckets('actors');
    const featuredOrder = ['Sivaji Ganesan', 'MGR', 'Gemini Ganesan', 'Vijay', 'Surya', 'Dhanush', 'Rajinikanth', 'Ajith', 'Vikram', 'Karthi'];
    const featuredActors = featuredOrder.filter(name => actorBuckets[name] && actorBuckets[name].length > 0);
    if (featuredActors.length > 0) {
        const artistWrap = document.createElement('section');
        artistWrap.className = 'section compact-section';
        artistWrap.innerHTML = `
            <div class="section-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <h2 class="section-title" style="margin-bottom:0;">Legends &amp; Artists</h2>
                <button class="text-link-btn" id="home-all-artists-btn">All Artists →</button>
            </div>
            <div class="filter-chips-row" id="home-artist-chips"></div>
        `;
        const chipsRow = artistWrap.querySelector('#home-artist-chips');
        featuredActors.forEach(name => {
            const chip = document.createElement('button');
            chip.className = 'filter-chip legend-chip';
            chip.innerHTML = `<span>${name}</span><span class="chip-count">${actorBuckets[name].length}</span>`;
            chip.addEventListener('click', () => openLibraryWithFilter({ tab: 'artists', artistCategory: 'actors', artistName: name }));
            chipsRow.appendChild(chip);
        });
        artistWrap.querySelector('#home-all-artists-btn').addEventListener('click', () => {
            openLibraryWithFilter({ tab: 'artists', artistCategory: 'actors', artistName: 'All' });
        });
        dynamicContent.appendChild(artistWrap);
    }

    const retroSongs = allSongs.filter(s => songMatchesVibe(s, 'Retro Classics'));
    if (retroSongs.length > 0) {
        dynamicContent.appendChild(createSection('Retro Classics', retroSongs.slice(0, 12), retroSongs, true));
    }

    const recentlyAdded = [...allSongs].slice(0, 6);
    dynamicContent.appendChild(createSection('Recently Added', recentlyAdded, allSongs, false)); 
    dynamicContent.appendChild(createSection('All Tracks', allSongs, allSongs, false));
    lucide.createIcons({root: dynamicContent});
}

function renderLibraryView() {
    dynamicContent.innerHTML = '';
    if(allSongs.length === 0) return;

    // Header + Segmented Switcher (By Vibes / By Artist)
    const header = document.createElement('div');
    header.className = 'view-header library-header-wrap';
    header.innerHTML = `
        <div>
            <h1>Your Library</h1>
            <p class="library-subtitle">${allSongs.length} unique tracks segregated by vibes &amp; artist</p>
        </div>
        <div class="library-tabs">
            <button class="library-tab-btn ${libraryTab === 'vibes' ? 'active' : ''}" id="tab-by-vibes">
                <i data-lucide="sparkles"></i> By Vibes
            </button>
            <button class="library-tab-btn ${libraryTab === 'artists' ? 'active' : ''}" id="tab-by-artists">
                <i data-lucide="users"></i> By Artist
            </button>
        </div>
    `;
    dynamicContent.appendChild(header);

    header.querySelector('#tab-by-vibes').addEventListener('click', () => {
        libraryTab = 'vibes';
        renderLibraryView();
    });
    header.querySelector('#tab-by-artists').addEventListener('click', () => {
        libraryTab = 'artists';
        renderLibraryView();
    });

    if (libraryTab === 'vibes') {
        const likes = getLikedSongs();
        const eraPool = allSongs.filter(s => songMatchesEra(s, selectedEraFilter));
        const favSongs = eraPool.filter(s => likes.includes(s.id));

        // Era Toggle (All Eras | Old Classics | Modern)
        const eraBar = document.createElement('div');
        eraBar.className = 'artist-subtabs';
        const eras = [
            { key: 'all', label: `All Eras (${allSongs.length})`, icon: 'layers' },
            { key: 'retro', label: `Old Classics (${allSongs.filter(s => s.isRetro).length})`, icon: 'disc-3' },
            { key: 'modern', label: `Modern (${allSongs.filter(s => !s.isRetro).length})`, icon: 'radio' }
        ];
        eras.forEach(era => {
            const btn = document.createElement('button');
            btn.className = `artist-subtab-btn ${selectedEraFilter === era.key ? 'active' : ''}`;
            btn.innerHTML = `<i data-lucide="${era.icon}"></i> ${era.label}`;
            btn.addEventListener('click', () => {
                selectedEraFilter = era.key;
                renderLibraryView();
            });
            eraBar.appendChild(btn);
        });
        dynamicContent.appendChild(eraBar);

        // Vibe Filter Chips
        const chipsBar = document.createElement('div');
        chipsBar.className = 'filter-chips-row';
        const vibeOptions = [{ key: 'All', label: 'All Vibes', count: eraPool.length }]
            .concat(VIBE_CONFIG.map(v => ({
                key: v.key,
                label: v.label,
                count: eraPool.filter(s => songMatchesVibe(s, v.key)).length
            })).filter(v => v.count > 0));

        vibeOptions.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = `filter-chip ${selectedVibeFilter === opt.key ? 'active' : ''}`;
            btn.innerHTML = `<span>${opt.label}</span><span class="chip-count">${opt.count}</span>`;
            btn.addEventListener('click', () => {
                selectedVibeFilter = opt.key;
                renderLibraryView();
            });
            chipsBar.appendChild(btn);
        });
        dynamicContent.appendChild(chipsBar);

        if (selectedVibeFilter === 'All' && favSongs.length > 0) {
            dynamicContent.appendChild(createSection('Your Favorites', favSongs, favSongs));
        }

        const vibesToRender = selectedVibeFilter === 'All'
            ? VIBE_CONFIG
            : VIBE_CONFIG.filter(v => v.key === selectedVibeFilter);

        vibesToRender.forEach(v => {
            const moodSongs = eraPool.filter(s => songMatchesVibe(s, v.key));
            if (moodSongs.length > 0) {
                dynamicContent.appendChild(createSection(`${v.label} (${moodSongs.length})`, moodSongs, moodSongs));
            }
        });
    } else {
        // By Artist: Sub-category switcher (Actors & Legends | Singers | Music Directors)
        const subBar = document.createElement('div');
        subBar.className = 'artist-subtabs';
        const categories = [
            { key: 'actors', label: 'Actors & Legends', icon: 'star' },
            { key: 'singers', label: 'Singers', icon: 'mic-2' },
            { key: 'composers', label: 'Music Directors', icon: 'music' }
        ];
        categories.forEach(cat => {
            const btn = document.createElement('button');
            btn.className = `artist-subtab-btn ${selectedArtistCategory === cat.key ? 'active' : ''}`;
            btn.innerHTML = `<i data-lucide="${cat.icon}"></i> ${cat.label}`;
            btn.addEventListener('click', () => {
                selectedArtistCategory = cat.key;
                selectedArtistName = 'All';
                renderLibraryView();
            });
            subBar.appendChild(btn);
        });
        dynamicContent.appendChild(subBar);

        const buckets = getArtistBuckets(selectedArtistCategory);
        const sortedNames = Object.keys(buckets).sort((a, b) => {
            if (selectedArtistCategory === 'actors') {
                const priority = ['Sivaji Ganesan', 'MGR', 'Gemini Ganesan'];
                const pa = priority.indexOf(a);
                const pb = priority.indexOf(b);
                if (pa !== -1 || pb !== -1) {
                    if (pa === -1) return 1;
                    if (pb === -1) return -1;
                    return pa - pb;
                }
            }
            return buckets[b].length - buckets[a].length || a.localeCompare(b);
        });

        // Artist Filter Chips
        const chipsBar = document.createElement('div');
        chipsBar.className = 'filter-chips-row';
        const allBtn = document.createElement('button');
        allBtn.className = `filter-chip ${selectedArtistName === 'All' ? 'active' : ''}`;
        allBtn.innerHTML = `<span>All (${sortedNames.length})</span>`;
        allBtn.addEventListener('click', () => {
            selectedArtistName = 'All';
            renderLibraryView();
        });
        chipsBar.appendChild(allBtn);

        sortedNames.slice(0, 30).forEach(name => {
            const btn = document.createElement('button');
            btn.className = `filter-chip ${selectedArtistName === name ? 'active' : ''}`;
            btn.innerHTML = `<span>${name}</span><span class="chip-count">${buckets[name].length}</span>`;
            btn.addEventListener('click', () => {
                selectedArtistName = name;
                renderLibraryView();
            });
            chipsBar.appendChild(btn);
        });
        dynamicContent.appendChild(chipsBar);

        const namesToRender = selectedArtistName === 'All' ? sortedNames : sortedNames.filter(n => n === selectedArtistName);
        namesToRender.forEach(name => {
            dynamicContent.appendChild(createSection(`${name} (${buckets[name].length})`, buckets[name], buckets[name]));
        });
    }

    lucide.createIcons({ root: dynamicContent });
}

function renderFavoritesView() {
    dynamicContent.innerHTML = '';
    const likes = getLikedSongs();
    const favSongs = allSongs.filter(s => likes.includes(s.id));
    if(favSongs.length === 0) {
        dynamicContent.innerHTML = '<div class="no-results">No favorites yet. Log in and click the heart icon on any song!</div>';
        return;
    }
    dynamicContent.appendChild(createSection('Liked Songs', favSongs, favSongs));
}

function renderSmartMoodView(mood) {
    dynamicContent.innerHTML = '';
    const baseFiltered = allSongs.filter(s => songMatchesVibe(s, mood));
    const vibeMeta = VIBE_CONFIG.find(v => v.key === mood);
    const label = vibeMeta ? vibeMeta.label : `${mood} Mix`;

    const header = document.createElement('div');
    header.className = 'view-header library-header-wrap';
    header.innerHTML = `
        <div>
            <h1>${label}</h1>
            <p class="library-subtitle">${vibeMeta ? vibeMeta.desc : ''} • ${baseFiltered.length} songs</p>
        </div>
    `;
    dynamicContent.appendChild(header);

    if (mood === 'Retro Classics') {
        // Sub-genre filter chips for old classic songs
        const chipsBar = document.createElement('div');
        chipsBar.className = 'filter-chips-row';
        const genreOptions = [{ key: 'All', count: baseFiltered.length }]
            .concat(RETRO_GENRES.map(g => ({
                key: g,
                count: baseFiltered.filter(s => s.retroGenre === g).length
            })).filter(g => g.count > 0));

        genreOptions.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = `filter-chip ${selectedRetroGenre === opt.key ? 'active' : ''}`;
            btn.innerHTML = `<span>${opt.key === 'All' ? 'All Classics' : opt.key}</span><span class="chip-count">${opt.count}</span>`;
            btn.addEventListener('click', () => {
                selectedRetroGenre = opt.key;
                renderSmartMoodView('Retro Classics');
            });
            chipsBar.appendChild(btn);
        });
        dynamicContent.appendChild(chipsBar);

        const shown = selectedRetroGenre === 'All'
            ? baseFiltered
            : baseFiltered.filter(s => s.retroGenre === selectedRetroGenre);
        const sectionTitle = selectedRetroGenre === 'All'
            ? `All Retro Classics (${shown.length})`
            : `${selectedRetroGenre} (${shown.length})`;
        dynamicContent.appendChild(createSection(sectionTitle, shown, shown));
    } else {
        // Era filter chips inside Drive / Mood playlists (All | Old Classics | Modern)
        const retroCount = baseFiltered.filter(s => s.isRetro).length;
        const modernCount = baseFiltered.filter(s => !s.isRetro).length;
        if (retroCount > 0 && modernCount > 0) {
            const eraBar = document.createElement('div');
            eraBar.className = 'filter-chips-row';
            [
                { key: 'all', label: 'All Songs', count: baseFiltered.length },
                { key: 'retro', label: 'Old Classics', count: retroCount },
                { key: 'modern', label: 'Modern', count: modernCount }
            ].forEach(opt => {
                const btn = document.createElement('button');
                btn.className = `filter-chip ${selectedEraFilter === opt.key ? 'active' : ''}`;
                btn.innerHTML = `<span>${opt.label}</span><span class="chip-count">${opt.count}</span>`;
                btn.addEventListener('click', () => {
                    selectedEraFilter = opt.key;
                    renderSmartMoodView(mood);
                });
                eraBar.appendChild(btn);
            });
            dynamicContent.appendChild(eraBar);
        }

        const filtered = baseFiltered.filter(s => songMatchesEra(s, selectedEraFilter));
        if (filtered.length === 0) {
            const randomSongs = [...allSongs].sort(() => 0.5 - Math.random()).slice(0, 6);
            dynamicContent.appendChild(createSection(label, randomSongs, randomSongs));
        } else {
            dynamicContent.appendChild(createSection(`${label} (${filtered.length})`, filtered, filtered));
        }
    }
    lucide.createIcons({ root: dynamicContent });
}

function renderSearchView(query) {
    dynamicContent.innerHTML = '';
    const qLower = query.toLowerCase().trim();
    
    if (qLower === '') {
        dynamicContent.innerHTML = '<div class="no-results">Type something to search for songs, artists, or movies.</div>';
        return;
    }

    const isMovieSearch = qLower.includes('movie') || qLower.includes('film');
    const isSongSearch = qLower.includes('song');
    const isArtistSearch = qLower.includes('artist') || qLower.includes('by ') || qLower.includes('singer');
    
    const tokens = qLower.split(/\s+/)
                         .filter(t => t.length > 0 && !['songs', 'song', 'movie', 'film', 'by', 'the', 'of'].includes(t));
    
    if (tokens.length === 0) {
        tokens.push(qLower);
    }

    const filteredSongs = allSongs.filter(song => {
        const searchText = `${song.title} ${song.artist} ${song.movie || ''} ${song.actors || ''} ${song.musicDirector || ''} ${song.genre}`.toLowerCase();
        
        // If searching for "movie", prioritize movie/actor matches
        if (isMovieSearch) {
            return tokens.some(t => (song.movie && song.movie.toLowerCase().includes(t)) || (song.actors && song.actors.toLowerCase().includes(t)));
        }
        
        // Default: require all tokens to be present somewhere
        return tokens.every(token => searchText.includes(token));
    });

    if(filteredSongs.length === 0) {
        dynamicContent.innerHTML = `<div class="no-results">No results found for "${query}"</div>`;
        return;
    }

    const viewHeader = document.createElement('div');
    viewHeader.className = 'view-header';
    viewHeader.innerHTML = `
        <h1>Results for "${query}"</h1>
        <button class="play-all-btn primary" id="global-play-search">
            <i data-lucide="play-circle"></i> Play All
        </button>
    `;
    dynamicContent.appendChild(viewHeader);

    document.getElementById('global-play-search').addEventListener('click', () => {
        currentPlaylist = filteredSongs;
        playSong(filteredSongs[0].id);
    });

    dynamicContent.appendChild(createSection('', filteredSongs, filteredSongs));
    lucide.createIcons({root: viewHeader});
}

function createSection(title, songsToRender, contextPlaylist, showPlayAll = true) {
    const section = document.createElement('section');
    section.className = 'section';
    
    const sectionHeader = document.createElement('div');
    sectionHeader.className = 'section-header';
    sectionHeader.style.display = 'flex';
    sectionHeader.style.justifyContent = 'space-between';
    sectionHeader.style.alignItems = 'center';
    sectionHeader.style.marginBottom = '20px';

    const h2 = document.createElement('h2');
    h2.className = 'section-title';
    h2.style.marginBottom = '0';
    h2.textContent = title;
    
    if (title && title.trim() !== '') {
        if (showPlayAll) {
            const playAllBtn = document.createElement('button');
            playAllBtn.className = 'play-all-btn';
            playAllBtn.innerHTML = '<i data-lucide="play-circle"></i> Play All';

            playAllBtn.addEventListener('click', () => {
                if(songsToRender.length > 0) {
                    currentPlaylist = contextPlaylist;
                    playSong(songsToRender[0].id);
                }
            });
            sectionHeader.appendChild(h2);
            sectionHeader.appendChild(playAllBtn);
        } else {
            sectionHeader.appendChild(h2);
        }
    } else {
        sectionHeader.style.display = 'none'; 
    }

    section.appendChild(sectionHeader);

    const grid = document.createElement('div');
    grid.className = 'grid-container';

    const likes = getLikedSongs();

    songsToRender.forEach(song => {
        const card = document.createElement('div');
        card.className = 'music-card';
        if(currentSongId === song.id) card.classList.add('active-card');
        
        const isLiked = likes.includes(song.id);
        const heartClass = isLiked ? 'liked' : '';
        const heartFill = isLiked ? 'var(--accent)' : 'none';
        
        const isDownloaded = downloadedSongIds.includes(song.id);
        const dlClass = isDownloaded ? 'downloaded' : '';
        const dlIcon = isDownloaded ? 'check-circle' : 'download';
        
        const durationFormatted = song.duration ? formatTime(song.duration) : '';

        const subtitleText = song.movie && song.movie !== 'Unknown Movie'
            ? `${song.movie} • ${song.artist}`
            : song.artist;

        card.innerHTML = `
            <div class="card-img-wrapper">
                <img src="${song.thumbnail}" alt="${song.movie || song.title} Poster" loading="lazy" onerror="this.onerror=null; this.src='https://cdn-icons-png.flaticon.com/512/26/26437.png'; this.nextElementSibling.style.display='flex';">
                <div class="card-artist-overlay" style="display:none;">${song.artist}</div>
                <div class="card-duration-tag">${durationFormatted}</div>
                <button class="card-download-btn ${dlClass}" data-id="${song.id}">
                    <i data-lucide="${dlIcon}" style="width: 16px; height: 16px;"></i>
                </button>
                <button class="card-like-btn ${heartClass}" data-id="${song.id}">
                    <i data-lucide="heart" style="fill: ${heartFill}; width: 16px; height: 16px;"></i>
                </button>
                <button class="card-play-btn" data-id="${song.id}">
                    <i data-lucide="${currentSongId === song.id && isPlaying ? 'pause' : 'play'}" style="margin-left: ${currentSongId === song.id && isPlaying ? '0' : '2px'}"></i>
                </button>
            </div>
            <h3 class="card-title">${song.title}</h3>
            <p class="card-subtitle" title="${subtitleText}">${subtitleText}</p>
        `;

        const cardLikeBtn = card.querySelector('.card-like-btn');
        cardLikeBtn.addEventListener('click', (e) => {
            e.stopPropagation(); 
            toggleLike(song.id);
        });

        const cardDownloadBtn = card.querySelector('.card-download-btn');
        cardDownloadBtn.addEventListener('click', (e) => {
            e.stopPropagation(); 
            toggleDownload(song);
        });

        card.addEventListener('click', () => {
            currentPlaylist = contextPlaylist; 
            playSong(song.id);
        });
        
        grid.appendChild(card);
    });

    section.appendChild(grid);
    lucide.createIcons({root: section});
    return section;
}

function reRenderCurrentView() {
    if(navHome.classList.contains('active')) renderHomeView();
    else if(navSearch.classList.contains('active')) renderSearchView(searchInput.value);
    else if(navLibrary.classList.contains('active')) renderLibraryView();
    else if(navFavorites.classList.contains('active')) renderFavoritesView();
    else if(navRetro && navRetro.classList.contains('active')) renderSmartMoodView('Retro Classics');
    else if(navMorningDrive && navMorningDrive.classList.contains('active')) renderSmartMoodView('Morning Drive');
    else if(navAfternoonDrive && navAfternoonDrive.classList.contains('active')) renderSmartMoodView('Afternoon Drive');
    else if(navNightDrive && navNightDrive.classList.contains('active')) renderSmartMoodView('Night Drive');
    else if(navSoloDrive && navSoloDrive.classList.contains('active')) renderSmartMoodView('Solo Drive');
    else if(navChill.classList.contains('active')) renderSmartMoodView('Chill');
    else if(navMassKuthu && navMassKuthu.classList.contains('active')) renderSmartMoodView('Mass & Kuthu');
    else if(navWorkout.classList.contains('active')) renderSmartMoodView('Workout');
    else if(navFocus.classList.contains('active')) renderSmartMoodView('Focus');
    
    if(isQueueOpen) renderQueueView();
}

function toggleLike(songId) {
    if(!currentUser) {
        alert("Please login to like songs!");
        authModal.style.display = 'flex';
        return;
    }
    
    if(currentUser.likedSongs.includes(songId)) {
        currentUser.likedSongs = currentUser.likedSongs.filter(id => id !== songId);
    } else {
        currentUser.likedSongs.push(songId);
    }
    localStorage.setItem(STORAGE_USER, JSON.stringify(currentUser));
    syncLikes();
    updateLikeIcon();
    reRenderCurrentView();
}

// --- Offline Download Logic ---
async function toggleDownload(song) {
    if(!('caches' in window)) {
        alert("Offline mode not supported by this browser.");
        return;
    }
    const cache = await caches.open('tuneit-offline-songs');
    const isDownloaded = downloadedSongIds.includes(song.id);

    if(isDownloaded) {
        if(confirm(`Remove "${song.title}" from offline downloads?`)) {
            await cache.delete(song.url);
            downloadedSongIds = downloadedSongIds.filter(id => id !== song.id);
            reRenderCurrentView();
        }
    } else {
        alert(`Downloading "${song.title}" for offline playback...`);
        try {
            // Fetch directly (using crossorigin if needed)
            const res = await fetch(song.url, { mode: 'cors' });
            if(!res.ok) throw new Error("Network response was not ok");
            await cache.put(song.url, res.clone());
            downloadedSongIds.push(song.id);
            reRenderCurrentView();
        } catch(e) {
            console.error(e);
            alert("Failed to download. Ensure CORS allows caching.");
        }
    }
}

// --- Queue Logic ---
function toggleQueue() {
    isQueueOpen = !isQueueOpen;
    if(isQueueOpen) {
        queuePanel.classList.add('open');
        btnQueueToggle.classList.add('active');
        renderQueueView();
    } else {
        queuePanel.classList.remove('open');
        btnQueueToggle.classList.remove('active');
    }
}

btnQueueToggle.addEventListener('click', toggleQueue);
btnCloseQueue.addEventListener('click', toggleQueue);

function openFullPlayer() {
    if (window.innerWidth > 1024) return;
    fullPlayerOverlay.style.display = 'flex';
    setTimeout(() => fullPlayerOverlay.classList.add('open'), 10);
}

function closeFullPlayer() {
    fullPlayerOverlay.classList.remove('open');
    setTimeout(() => fullPlayerOverlay.style.display = 'none', 400);
}

nowPlayingContainer.addEventListener('click', () => {
    if (window.innerWidth <= 1024) openFullPlayer();
});
fpCloseBtn.addEventListener('click', closeFullPlayer);
fpPlayPauseBtn.addEventListener('click', togglePlayPause);
fpPrevBtn.addEventListener('click', playPrev);
fpNextBtn.addEventListener('click', playNext);
fpShuffleBtn.addEventListener('click', () => { isShuffle = !isShuffle; updateControlStyles(); savePlaybackState(); });
fpRepeatBtn.addEventListener('click', () => { repeatMode = (repeatMode + 1) % 3; updateControlStyles(); savePlaybackState(); });

function renderQueueView() {
    queueList.innerHTML = '';
    if(currentPlaylist.length === 0 || currentIndex === -1) {
        queueList.innerHTML = '<p class="no-results" style="font-size:12px;">Queue is empty.</p>';
        return;
    }
    
    for(let i = currentIndex; i < currentPlaylist.length; i++) {
        const song = currentPlaylist[i];
        const item = document.createElement('div');
        item.className = `queue-item ${i === currentIndex ? 'active' : ''}`;
        item.innerHTML = `
            <img src="${song.thumbnail}" class="queue-img" alt="">
            <div class="queue-info">
                <div class="queue-title">${song.title}</div>
                <div class="queue-artist">${song.artist}</div>
            </div>
            ${i === currentIndex && isPlaying ? '<i data-lucide="bar-chart-2" style="color:var(--accent); width:16px;"></i>' : ''}
        `;
        
        item.addEventListener('click', () => playSong(song.id));
        queueList.appendChild(item);
    }
    lucide.createIcons({root: queueList});
}

// --- Smart Lookahead Audio Buffer (for Driving & Unstable Networks) ---
const DRIVE_BUFFER_CACHE = 'tuneit-drive-buffer';
const MAX_BUFFERED_TRACKS = 15;
let activeBlobUrl = null;
let isPrefetching = false;
let bufferedUrlsSet = new Set();

function updateBufferStatusUI(text, state = 'ready') {
    const el = document.getElementById('car-buffer-status');
    if (!el) return;
    el.dataset.state = state;
    const span = el.querySelector('span');
    if (span) span.textContent = text;
}

async function getCachedAudioBlobUrl(songUrl) {
    if (!('caches' in window)) return null;
    try {
        for (const cacheName of ['tuneit-offline-songs', DRIVE_BUFFER_CACHE]) {
            const cache = await caches.open(cacheName);
            const match = await cache.match(songUrl);
            if (match) {
                const blob = await match.blob();
                if (blob && blob.size > 0) {
                    if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
                    activeBlobUrl = URL.createObjectURL(blob);
                    return activeBlobUrl;
                }
            }
        }
    } catch (e) {}
    return null;
}

async function bufferSingleSong(song) {
    if (!song || !song.url || !('caches' in window) || !navigator.onLine) return false;
    try {
        const offlineCache = await caches.open('tuneit-offline-songs');
        if (await offlineCache.match(song.url)) {
            bufferedUrlsSet.add(song.url);
            return true;
        }
        const bufCache = await caches.open(DRIVE_BUFFER_CACHE);
        if (await bufCache.match(song.url)) {
            bufferedUrlsSet.add(song.url);
            return true;
        }
        const res = await fetch(song.url, { mode: 'cors' });
        if (!res.ok) return false;
        await bufCache.put(song.url, res.clone());
        bufferedUrlsSet.add(song.url);

        // Trim rolling buffer to prevent excess storage use
        const keys = await bufCache.keys();
        if (keys.length > MAX_BUFFERED_TRACKS) {
            const excess = keys.length - MAX_BUFFERED_TRACKS;
            for (let i = 0; i < excess; i++) {
                await bufCache.delete(keys[i]);
                bufferedUrlsSet.delete(keys[i].url);
            }
        }
        return true;
    } catch (e) {
        return false;
    }
}

async function prefetchUpcomingTracks(startIdx, lookahead = 2) {
    if (isPrefetching || !currentPlaylist || currentPlaylist.length === 0) return;
    if (!navigator.onLine) {
        updateBufferStatusUI('Offline • Using Buffer', 'offline');
        return;
    }
    isPrefetching = true;
    const targets = [];
    for (let offset = 0; offset <= lookahead; offset++) {
        const idx = (startIdx + offset) % currentPlaylist.length;
        if (currentPlaylist[idx]) targets.push(currentPlaylist[idx]);
    }
    let readyCount = 0;
    updateBufferStatusUI(`Buffering next ${lookahead}...`, 'buffering');
    for (const song of targets) {
        const ok = await bufferSingleSong(song);
        if (ok) readyCount++;
    }
    isPrefetching = false;
    if (!navigator.onLine) {
        updateBufferStatusUI('Offline • Using Buffer', 'offline');
    } else if (readyCount > 0) {
        const ahead = Math.max(0, readyCount - 1);
        updateBufferStatusUI(ahead > 0 ? `Buffered • +${ahead} ready` : 'Buffered • Ready', 'ready');
    } else {
        updateBufferStatusUI('Streaming Live', 'ready');
    }
}

// --- Playback Logic ---

function hasSafeNativeMediaBridge() {
    // Only call native claimBluetoothFocus / updatePlayback on APK v2.3+ (which exposes getAppVersion
    // and does NOT call AudioManager.requestAudioFocus() that steals focus from WebView <audio>).
    return !!(window.Tune4meNative && typeof window.Tune4meNative.getAppVersion === 'function');
}

let userPausedExplicitly = false;

function attemptAudioPlay(song, retriedWithoutCors = false) {
    userPausedExplicitly = false;
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    const playPromise = audio.play();
    if (!playPromise || typeof playPromise.then !== 'function') return;

    playPromise.then(() => {
        if (isVisualizerEnabled && !isDrivingMode && !audioCtx) initVisualizer();
        else startVisualizerLoop();
    }).catch(e => {
        console.error("Playback failed:", e);
        // Retry once without crossOrigin in case WebView/CORS rejected the media response
        if (!retriedWithoutCors && song && song.url && audio.hasAttribute('crossorigin')) {
            audio.removeAttribute('crossorigin');
            audio.src = song.url;
            audio.load();
            attemptAudioPlay(song, true);
            return;
        }
        updatePlayIcons('play');
        updateBufferStatusUI(
            e && e.name === 'NotAllowedError' ? 'Tap Play to start' : 'Tap Play to retry',
            'offline'
        );
    });
}

function playSong(songId, forcePlay = false) {
    const songIndex = currentPlaylist.findIndex(s => s.id === songId);
    if(songIndex === -1) return;
    
    const song = currentPlaylist[songIndex];

    if(currentSongId === songId && !forcePlay) {
        togglePlayPause();
        return;
    }

    const isSameTrack = (currentSongId === songId);
    currentIndex = songIndex;
    currentSongId = songId;

    // Set src and call audio.play() synchronously inside user gesture so Android/mobile never blocks playback.
    // sw.js serves buffered/offline tracks with proper HTTP 206 Partial Content Range headers!
    if (!isSameTrack || !audio.src || audio.error || audio.networkState === 3) {
        if (activeBlobUrl) { URL.revokeObjectURL(activeBlobUrl); activeBlobUrl = null; }
        audio.src = song.url;
        audio.load();
    }

    if (bufferedUrlsSet.has(song.url)) {
        updateBufferStatusUI(navigator.onLine ? 'Playing from Buffer' : 'Offline • Playing Buffer', navigator.onLine ? 'ready' : 'offline');
    } else {
        updateBufferStatusUI('Loading track...', 'buffering');
    }

    attemptAudioPlay(song);
    
    bottomTitle.textContent = song.title;
    bottomArtist.textContent = song.artist;
    bottomAlbumArt.src = song.thumbnail;
    
    // Sync Full Player
    fpTitle.textContent = song.title;
    fpArtist.textContent = song.artist;
    fpArt.src = song.thumbnail;
    
    updateLikeIcon();
    updateCarModeUI();
    syncActiveCardIcons();
    setupMediaSession(song);
    savePlaybackState();

    // Proactively buffer current + upcoming tracks in background (3 ahead in Driving Mode, 2 normally)
    prefetchUpcomingTracks(songIndex, isDrivingMode ? 3 : 2);
}

function togglePlayPause() {
    if(!currentSongId && currentPlaylist.length > 0) {
        playSong(currentPlaylist[0].id, true);
        return;
    } else if(!currentSongId && allSongs.length > 0) {
        currentPlaylist = allSongs;
        playSong(currentPlaylist[0].id, true);
        return;
    }
    if(!currentSongId) return;

    if (audio.paused) {
        const song = currentPlaylist.find(s => s.id === currentSongId) || allSongs.find(s => s.id === currentSongId);
        if (song && (!audio.src || audio.error || audio.networkState === 3)) {
            audio.src = song.url;
            audio.load();
        }
        attemptAudioPlay(song);
    } else {
        userPausedExplicitly = true;
        audio.pause();
    }
}

function playNext() {
    if(currentPlaylist.length === 0) return;
    if(isShuffle) {
        let nextIdx = Math.floor(Math.random() * currentPlaylist.length);
        playSong(currentPlaylist[nextIdx].id, true);
    } else {
        let nextIdx = currentIndex + 1;
        if(nextIdx >= currentPlaylist.length) {
            if(repeatMode === 1) nextIdx = 0; 
            else return; 
        }
        playSong(currentPlaylist[nextIdx].id, true);
    }
}

function playPrev() {
    if(currentPlaylist.length === 0) return;
    if(audio.currentTime > 3) {
        audio.currentTime = 0;
    } else {
        let prevIdx = currentIndex - 1;
        if(prevIdx < 0) {
            if(repeatMode === 1) prevIdx = currentPlaylist.length - 1;
            else prevIdx = 0;
        }
        playSong(currentPlaylist[prevIdx].id, true);
    }
}

function syncNativeMediaSession(songOverride) {
    const song = songOverride || allSongs.find(s => s.id === currentSongId);
    if (!song) return;
    if (hasSafeNativeMediaBridge() && typeof window.Tune4meNative.updatePlayback === 'function') {
        try {
            const durMs = (audio.duration && !isNaN(audio.duration)) ? Math.round(audio.duration * 1000) : 0;
            const posMs = (audio.currentTime && !isNaN(audio.currentTime)) ? Math.round(audio.currentTime * 1000) : 0;
            window.Tune4meNative.updatePlayback(
                song.title || 'Tune4me',
                song.artist || '',
                song.movie && song.movie !== 'Unknown Movie' ? song.movie : 'Tune4me',
                !!isPlaying,
                durMs,
                posMs
            );
        } catch (e) {}
    }
}

function setupMediaSession(song) {
    if ('mediaSession' in navigator) {
        const imgType = (song.thumbnail && song.thumbnail.toLowerCase().includes('.png')) ? 'image/png' : 'image/jpeg';
        navigator.mediaSession.metadata = new MediaMetadata({
            title: song.title,
            artist: song.artist,
            album: song.movie && song.movie !== 'Unknown Movie' ? song.movie : 'Tune4me',
            artwork: [ { src: song.thumbnail, sizes: '512x512', type: imgType } ]
        });

        try {
            navigator.mediaSession.setActionHandler('play', () => {
                if (audio.paused) togglePlayPause();
            });
            navigator.mediaSession.setActionHandler('pause', () => {
                if (!audio.paused) audio.pause();
            });
            navigator.mediaSession.setActionHandler('stop', () => audio.pause());
            navigator.mediaSession.setActionHandler('previoustrack', playPrev);
            navigator.mediaSession.setActionHandler('nexttrack', playNext);
            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (details && typeof details.seekTime === 'number' && audio.duration) {
                    audio.currentTime = details.seekTime;
                }
            });
        } catch (e) {}
    }
    syncNativeMediaSession(song);
}

// Native Android Bluetooth AVRCP / Steering-Wheel Button Handler (called from MainActivity.java)
let preDuckVolume = null;
window.__tune4meMediaAction = function(action) {
    if (action === 'play') {
        if (!currentSongId) togglePlayPause();
        else if (audio.paused) audio.play().catch(() => {});
    } else if (action === 'pause') {
        if (!audio.paused) audio.pause();
    } else if (action === 'toggle') {
        togglePlayPause();
    } else if (action === 'next') {
        playNext();
    } else if (action === 'prev') {
        playPrev();
    } else if (action === 'duck') {
        if (preDuckVolume === null) preDuckVolume = audio.volume;
        audio.volume = Math.max(0.2, preDuckVolume * 0.25);
    } else if (action === 'unduck') {
        if (preDuckVolume !== null) {
            audio.volume = preDuckVolume;
            preDuckVolume = null;
        }
    }
};

// Controls Listeners
bottomPlayBtn.addEventListener('click', togglePlayPause);
btnNext.addEventListener('click', playNext);
btnPrev.addEventListener('click', playPrev);

btnShuffle.addEventListener('click', () => {
    isShuffle = !isShuffle;
    updateControlStyles();
    savePlaybackState();
});

btnRepeat.addEventListener('click', () => {
    repeatMode = (repeatMode + 1) % 3;
    updateControlStyles();
    savePlaybackState();
});

btnLike.addEventListener('click', () => {
    if(currentSongId) toggleLike(currentSongId);
});

btnMute.addEventListener('click', () => {
    if(isMuted) {
        audio.volume = previousVolume;
        isMuted = false;
    } else {
        previousVolume = audio.volume;
        audio.volume = 0;
        isMuted = true;
    }
    updateVolumeUI();
});

function updateLikeIcon() {
    const likes = getLikedSongs();
    if(likes.includes(currentSongId)) {
        btnLike.classList.add('liked');
        btnLike.innerHTML = '<i data-lucide="heart" style="fill: var(--accent); color: var(--accent);"></i>';
    } else {
        btnLike.classList.remove('liked');
        btnLike.innerHTML = '<i data-lucide="heart" style="color: var(--text-muted);"></i>';
    }
    lucide.createIcons();
}

function updateControlStyles() {
    btnShuffle.style.color = isShuffle ? 'var(--accent)' : 'var(--text-muted)';
    
    if(repeatMode === 0) {
        btnRepeat.style.color = 'var(--text-muted)';
        btnRepeat.innerHTML = '<i data-lucide="repeat"></i>';
    } else if(repeatMode === 1) {
        btnRepeat.style.color = 'var(--accent)';
        btnRepeat.innerHTML = '<i data-lucide="repeat"></i>';
    } else {
        btnRepeat.style.color = 'var(--accent)';
        btnRepeat.innerHTML = '<i data-lucide="repeat-1"></i>';
    }
    lucide.createIcons();
}

function syncActiveCardIcons() {
    document.querySelectorAll('.music-card.active-card').forEach(card => {
        card.classList.remove('active-card');
        const btn = card.querySelector('.card-play-btn');
        if (btn) {
            btn.innerHTML = '<i data-lucide="play" style="margin-left: 2px"></i>';
            lucide.createIcons({ root: btn });
        }
    });
    if (!currentSongId) return;
    document.querySelectorAll(`.card-play-btn[data-id="${CSS.escape(currentSongId)}"]`).forEach(btn => {
        const card = btn.closest('.music-card');
        if (card) card.classList.add('active-card');
        btn.innerHTML = `<i data-lucide="${isPlaying ? 'pause' : 'play'}" style="margin-left: ${isPlaying ? '0' : '2px'}"></i>`;
        lucide.createIcons({ root: btn });
    });
    if (isQueueOpen) renderQueueView();
}

function updatePlayIcons(state) {
    const isPlay = state === 'play';

    // Mini player (bottom bar)
    bottomPlayBtn.innerHTML = isPlay
        ? '<i data-lucide="play" id="play-icon-bottom" style="margin-left: 2px;"></i>'
        : '<i data-lucide="pause" id="play-icon-bottom"></i>';
    lucide.createIcons({ root: bottomPlayBtn });

    // Full-screen player overlay (mobile)
    if (fpPlayPauseBtn) {
        fpPlayPauseBtn.innerHTML = isPlay
            ? '<i data-lucide="play" style="margin-left:2px;"></i>'
            : '<i data-lucide="pause"></i>';
        lucide.createIcons({ root: fpPlayPauseBtn });
    }

    // Car Mode player
    if (carPlayBtn) {
        carPlayBtn.innerHTML = isPlay
            ? '<i data-lucide="play" style="margin-left:4px;"></i>'
            : '<i data-lucide="pause"></i>';
        lucide.createIcons({ root: carPlayBtn });
    }

    if ('mediaSession' in navigator)
        navigator.mediaSession.playbackState = isPlay ? 'paused' : 'playing';

    syncActiveCardIcons();
}

// --- Audio Events & Network Drop Resilience ---
let lastProgressTick = 0;
let lastStateSaveTime = 0;
let retryTimeout = null;

audio.addEventListener('play', () => {
    if (userPausedExplicitly) {
        // Block Android WebView from auto-resuming <audio> after Google Voice closes & releases audio focus
        audio.pause();
        return;
    }
    isPlaying = true;
    updatePlayIcons('pause');
    startVisualizerLoop();
    syncNativeMediaSession();
});

audio.addEventListener('pause', () => {
    isPlaying = false;
    updatePlayIcons('play');
    stopVisualizerLoop();
    savePlaybackState();
    syncNativeMediaSession();
});

audio.addEventListener('loadedmetadata', () => {
    const dur = formatTime(audio.duration);
    totalTimeEl.textContent = dur;
    if (fpTotalTimeEl) fpTotalTimeEl.textContent = dur;
    if (carTotalEl) carTotalEl.textContent = dur;
    syncNativeMediaSession();
});

audio.addEventListener('timeupdate', () => {
    if (!audio.duration || document.hidden) return;
    const now = Date.now();
    // Throttle UI updates to save CPU/battery on Android (every 500ms in Driving Mode/mobile, 250ms on desktop)
    const minInterval = (isDrivingMode || isMobileDevice()) ? 500 : 250;
    if (now - lastProgressTick < minInterval) return;
    lastProgressTick = now;

    const progressPercent = (audio.currentTime / audio.duration) * 100;
    const currentFormatted = formatTime(audio.currentTime);

    if (isDrivingMode) {
        if (carProgressFill) carProgressFill.style.width = `${progressPercent}%`;
        if (carCurrentEl) carCurrentEl.textContent = currentFormatted;
    } else {
        progressBarFill.style.width = `${progressPercent}%`;
        currentTimeEl.textContent = currentFormatted;
        if (fullPlayerOverlay && fullPlayerOverlay.classList.contains('open')) {
            if (fpProgressFill) fpProgressFill.style.width = `${progressPercent}%`;
            if (fpCurrentTimeEl) fpCurrentTimeEl.textContent = currentFormatted;
        }
    }

    // Save playback state at most once every 10 seconds to avoid localStorage churn
    if (now - lastStateSaveTime >= 10000) {
        lastStateSaveTime = now;
        savePlaybackState();
    }
});

audio.addEventListener('waiting', () => {
    updateBufferStatusUI(navigator.onLine ? 'Buffering...' : 'Weak signal • Waiting...', 'buffering');
});

audio.addEventListener('playing', () => {
    if (!navigator.onLine) {
        updateBufferStatusUI('Offline • Playing Buffer', 'offline');
    } else if (activeBlobUrl) {
        updateBufferStatusUI('Buffered • Smooth Play', 'ready');
    }
});

audio.addEventListener('stalled', () => {
    if (!navigator.onLine) {
        updateBufferStatusUI('No signal • Trying buffer...', 'offline');
    }
});

audio.addEventListener('error', async () => {
    if (!currentSongId || !currentPlaylist.length) return;
    if (!navigator.onLine) {
        updateBufferStatusUI('Offline • Skipping to buffered', 'offline');
        // Find next buffered track in playlist so music doesn't stop while driving
        for (let offset = 1; offset < currentPlaylist.length; offset++) {
            const idx = (currentIndex + offset) % currentPlaylist.length;
            const candidate = currentPlaylist[idx];
            if (candidate && bufferedUrlsSet.has(candidate.url)) {
                playSong(candidate.id);
                return;
            }
        }
    } else if (!retryTimeout) {
        const resumeAt = audio.currentTime || 0;
        retryTimeout = setTimeout(() => {
            retryTimeout = null;
            if (audio.paused && currentSongId) {
                audio.load();
                audio.currentTime = resumeAt;
                audio.play().catch(() => {});
            }
        }, 3000);
    }
});

window.addEventListener('offline', () => {
    updateBufferStatusUI('Offline • Using Buffer', 'offline');
});

window.addEventListener('online', () => {
    updateBufferStatusUI('Back Online • Buffering...', 'buffering');
    if (currentIndex >= 0) {
        prefetchUpcomingTracks(currentIndex, isDrivingMode ? 3 : 2);
    }
});

audio.addEventListener('ended', () => {
    if(repeatMode === 2) {
        audio.currentTime = 0;
        audio.play();
    } else {
        playNext();
    }
});

function formatTime(seconds) {
    if (isNaN(seconds)) return "0:00";
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
}

progressBarBg.addEventListener('click', (e) => {
    if(!currentSongId) return;
    const width = progressBarBg.clientWidth;
    const clickX = e.offsetX;
    if(audio.duration) {
        audio.currentTime = (clickX / width) * audio.duration;
        savePlaybackState();
    }
});

// Full-screen player progress bar — tap to seek
const fpProgressContainer = document.querySelector('.fp-progress-container');
if (fpProgressContainer) {
    fpProgressContainer.addEventListener('click', (e) => {
        if(!currentSongId || !audio.duration) return;
        const rect = fpProgressContainer.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        audio.currentTime = (clickX / rect.width) * audio.duration;
        savePlaybackState();
    });
}

volumeBarBg.addEventListener('click', (e) => {
    const width = volumeBarBg.clientWidth;
    const clickX = e.offsetX;
    let volumeLevel = clickX / width;
    if(volumeLevel < 0.05) volumeLevel = 0;
    if(volumeLevel > 0.95) volumeLevel = 1;
    
    audio.volume = volumeLevel;
    isMuted = volumeLevel === 0;
    updateVolumeUI();
});

function updateVolumeUI() {
    volumeBarFill.style.width = `${audio.volume * 100}%`;
    if(audio.volume === 0 || isMuted) {
        btnMute.innerHTML = '<i data-lucide="volume-x"></i>';
    } else if(audio.volume < 0.5) {
        btnMute.innerHTML = '<i data-lucide="volume-1"></i>';
    } else {
        btnMute.innerHTML = '<i data-lucide="volume-2"></i>';
    }
    lucide.createIcons();
}

// ============================================
// MOBILE NAV & DRAWER HANDLERS
// ============================================

function openMobileDrawer() {
    mobileDrawerOverlay.style.display = 'block';
    mobilePlaylistsDrawer.style.display = 'block';
    requestAnimationFrame(() => {
        mobileDrawerOverlay.classList.add('open');
        mobilePlaylistsDrawer.classList.add('open');
    });
    lucide.createIcons({ root: mobilePlaylistsDrawer });
}

function closeMobileDrawer() {
    mobileDrawerOverlay.classList.remove('open');
    mobilePlaylistsDrawer.classList.remove('open');
    setTimeout(() => {
        mobileDrawerOverlay.style.display = 'none';
        mobilePlaylistsDrawer.style.display = 'none';
    }, 400);
}

function setMobileNavActive(el) {
    document.querySelectorAll('.mobile-nav-item').forEach(i => i.classList.remove('active'));
    if (el) el.classList.add('active');
}

// Mobile Bottom Nav
if (mNavHome) mNavHome.addEventListener('click', (e) => {
    e.preventDefault();
    setMobileNavActive(mNavHome);
    updateNavUI('nav-home');
    renderHomeView();
    // Hide inline search
    if (mobileSearchInline) mobileSearchInline.style.display = 'none';
});

if (mNavSearch) mNavSearch.addEventListener('click', (e) => {
    e.preventDefault();
    setMobileNavActive(mNavSearch);
    updateNavUI('nav-search');
    renderSearchView('');
    // Show inline search and focus
    if (mobileSearchInline) {
        mobileSearchInline.style.display = 'flex';
        setTimeout(() => searchInputInline && searchInputInline.focus(), 100);
    }
});

if (mNavLibrary) mNavLibrary.addEventListener('click', (e) => {
    e.preventDefault();
    setMobileNavActive(mNavLibrary);
    updateNavUI('nav-library');
    renderLibraryView();
    if (mobileSearchInline) mobileSearchInline.style.display = 'none';
});

if (mNavPlaylists) mNavPlaylists.addEventListener('click', (e) => {
    e.preventDefault();
    setMobileNavActive(mNavPlaylists);
    openMobileDrawer();
});

if (mBtnLogout) mBtnLogout.addEventListener('click', (e) => {
    e.preventDefault();
    if (confirm('Log out of Tune4me?')) {
        localStorage.removeItem(STORAGE_USER);
        currentUser = null;
        updateAvatar();
        appContainer.style.display = 'none';
        authModal.style.display = 'flex';
    }
});

// Drawer close
if (mobileDrawerClose) mobileDrawerClose.addEventListener('click', closeMobileDrawer);
if (mobileDrawerOverlay) mobileDrawerOverlay.addEventListener('click', closeMobileDrawer);

// Drawer playlist items
function drawerNavigate(renderFn, activeNavId) {
    closeMobileDrawer();
    clearActiveNav();
    if (activeNavId) {
        const el = document.getElementById(activeNavId);
        if (el) el.classList.add('active');
    }
    setMobileNavActive(null); // clear mobile highlight
    setTimeout(renderFn, 350); // wait for drawer close animation
}

const mdFavorites = document.getElementById('md-nav-favorites');
const mdRetro = document.getElementById('md-nav-retro');
const mdMorningDrive = document.getElementById('md-nav-morning-drive');
const mdAfternoonDrive = document.getElementById('md-nav-afternoon-drive');
const mdNightDrive = document.getElementById('md-nav-night-drive');
const mdSoloDrive = document.getElementById('md-nav-solo-drive');
const mdChill = document.getElementById('md-nav-chill');
const mdMassKuthu = document.getElementById('md-nav-mass-kuthu');
const mdWorkout = document.getElementById('md-nav-workout');
const mdFocus = document.getElementById('md-nav-focus');

if (mdFavorites)      mdFavorites.addEventListener('click',      (e) => { e.preventDefault(); drawerNavigate(renderFavoritesView, 'nav-favorites'); });
if (mdRetro)          mdRetro.addEventListener('click',          (e) => { e.preventDefault(); selectedRetroGenre = 'All'; drawerNavigate(() => renderSmartMoodView('Retro Classics'), 'nav-retro'); });
if (mdMorningDrive)   mdMorningDrive.addEventListener('click',   (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Morning Drive'), 'nav-morning-drive'); });
if (mdAfternoonDrive) mdAfternoonDrive.addEventListener('click', (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Afternoon Drive'), 'nav-afternoon-drive'); });
if (mdNightDrive)     mdNightDrive.addEventListener('click',     (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Night Drive'), 'nav-night-drive'); });
if (mdSoloDrive)      mdSoloDrive.addEventListener('click',      (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Solo Drive'), 'nav-solo-drive'); });
if (mdChill)          mdChill.addEventListener('click',          (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Chill'), 'nav-chill'); });
if (mdMassKuthu)      mdMassKuthu.addEventListener('click',      (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Mass & Kuthu'), 'nav-mass-kuthu'); });
if (mdWorkout)        mdWorkout.addEventListener('click',        (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Workout'), 'nav-workout'); });
if (mdFocus)          mdFocus.addEventListener('click',          (e) => { e.preventDefault(); drawerNavigate(() => renderSmartMoodView('Focus'), 'nav-focus'); });

// Mobile inline search
if (searchInputInline) {
    searchInputInline.addEventListener('input', (e) => {
        renderSearchView(e.target.value);
    });
}

// Mobile menu button (hamburger) — shows playlists drawer
if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', () => {
    openMobileDrawer();
});

// ============================================
// ECO DRIVING MODE HANDLERS (Battery Saver + Buffer)
// ============================================
const btnDrivingModeTop = document.getElementById('btn-driving-mode');
const navDrivingMode = document.getElementById('nav-driving-mode');
const carVibeStrip = document.getElementById('car-vibe-strip');
const carWakeLockBtn = document.getElementById('car-wakelock');

let activeDriveVibe = null;
let wakeLockSentinel = null;
let isWakeLockDesired = false;

function getTimeOfDayDriveVibe() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return 'Morning Drive';
    if (h >= 12 && h < 18) return 'Afternoon Drive';
    return 'Night Drive';
}

let dimPeekTimer = null;

function brightenDimTemporarily() {
    if (!isDrivingMode || !isWakeLockDesired) return;
    document.body.classList.add('dim-peek');
    if (window.Tune4meNative && typeof window.Tune4meNative.setDrivingDimMode === 'function') {
        try { window.Tune4meNative.setDrivingDimMode(false); } catch (e) {}
    }
    if (dimPeekTimer) clearTimeout(dimPeekTimer);
    dimPeekTimer = setTimeout(() => {
        dimPeekTimer = null;
        if (isDrivingMode && isWakeLockDesired) {
            document.body.classList.remove('dim-peek');
            if (window.Tune4meNative && typeof window.Tune4meNative.setDrivingDimMode === 'function') {
                try { window.Tune4meNative.setDrivingDimMode(true); } catch (e) {}
            }
        }
    }, 8000); // Bright for 8s after any tap, then auto-dims back for night driving
}

async function setWakeLock(enable) {
    isWakeLockDesired = enable;
    if (dimPeekTimer) { clearTimeout(dimPeekTimer); dimPeekTimer = null; }
    document.body.classList.remove('dim-peek');
    document.body.classList.toggle('driving-dim', enable && isDrivingMode);
    if (carWakeLockBtn) carWakeLockBtn.classList.toggle('active', enable);
    const dimLabel = document.getElementById('car-dim-label');
    if (dimLabel) dimLabel.textContent = enable ? 'Dim On' : 'Dim Off';

    // Native Android low-brightness WakeLock (8% brightness when ON, normal sleep when OFF)
    if (window.Tune4meNative && typeof window.Tune4meNative.setDrivingDimMode === 'function') {
        try { window.Tune4meNative.setDrivingDimMode(enable && isDrivingMode); } catch (e) {}
    }

    if (!('wakeLock' in navigator)) return;
    try {
        if (enable && isDrivingMode) {
            wakeLockSentinel = await navigator.wakeLock.request('screen');
            wakeLockSentinel.addEventListener('release', () => {
                wakeLockSentinel = null;
            });
        } else if (wakeLockSentinel) {
            await wakeLockSentinel.release();
            wakeLockSentinel = null;
        }
    } catch (e) {}
}

// Tap anywhere on Driving Mode while Dim On is active to brighten for 8 seconds
if (carModeOverlay) {
    carModeOverlay.addEventListener('pointerdown', (e) => {
        if (isDrivingMode && isWakeLockDesired && !e.target.closest('#car-wakelock')) {
            brightenDimTemporarily();
        }
    }, { passive: true });
}

let activeCarQueueTitle = 'Playing Queue';

function startDriveVibePlaylist(vibeKey) {
    const matching = allSongs.filter(s => songMatchesVibe(s, vibeKey));
    if (matching.length === 0) return;
    activeDriveVibe = vibeKey;
    activeCarQueueTitle = `${vibeKey} (${matching.length} songs)`;
    currentPlaylist = matching;
    if (carVibeStrip) {
        carVibeStrip.querySelectorAll('.car-vibe-pill').forEach(p => {
            p.classList.toggle('active', p.dataset.vibe === vibeKey);
        });
    }
    const qBtn = document.getElementById('car-queue-btn');
    if (qBtn) qBtn.classList.remove('has-filter');
    playSong(matching[0].id, true);
}

const CAR_THEMES = [
    { key: 'ocean', label: 'Ocean Cyan' },
    { key: 'amber', label: 'Amber Gold' },
    { key: 'emerald', label: 'Emerald Cruise' },
    { key: 'ruby', label: 'Ruby Sport' }
];
let currentCarThemeIdx = Math.max(0, CAR_THEMES.findIndex(t => t.key === localStorage.getItem('tuneit_car_theme')));
let isHandsFreeActive = false;

function applyCarTheme(themeKey, announce = false) {
    if (!carModeOverlay) return;
    const idx = CAR_THEMES.findIndex(t => t.key === themeKey);
    currentCarThemeIdx = idx >= 0 ? idx : 0;
    const chosen = CAR_THEMES[currentCarThemeIdx];
    CAR_THEMES.forEach(t => carModeOverlay.classList.remove(`theme-${t.key}`));
    carModeOverlay.classList.add(`theme-${chosen.key}`);
    localStorage.setItem('tuneit_car_theme', chosen.key);
    if (announce && typeof setVoiceBanner === 'function') {
        setVoiceBanner(`✓ Theme: ${chosen.label}`, false);
    }
}

function cycleCarTheme() {
    const next = CAR_THEMES[(currentCarThemeIdx + 1) % CAR_THEMES.length];
    applyCarTheme(next.key, true);
}

function setHandsFreeMode(enable) {
    isHandsFreeActive = !!enable;
    const hfBtn = document.getElementById('car-handsfree-btn');
    if (hfBtn) hfBtn.classList.toggle('active', isHandsFreeActive);
    const appVer = (window.Tune4meNative && typeof window.Tune4meNative.getAppVersion === 'function')
        ? window.Tune4meNative.getAppVersion()
        : '';
    // On APK v2.8+, toggles silent Air Wave gestures (no looping beeps).
    // On older v2.4-v2.7 APKs, avoid calling setHandsFreeWakeWord(true) which started a beeping loop.
    if (window.Tune4meNative && typeof window.Tune4meNative.setHandsFreeWakeWord === 'function') {
        if (!isHandsFreeActive || appVer >= '2.8') {
            try {
                window.Tune4meNative.setHandsFreeWakeWord(isHandsFreeActive);
                return;
            } catch (e) {}
        } else if (typeof window.Tune4meNative.setWaveGesturesEnabled === 'function') {
            try { window.Tune4meNative.setWaveGesturesEnabled(true); } catch (e) {}
            setVoiceBanner('✓ Air Wave On • Wave hand over phone to speak', false);
            return;
        }
    }
    if (isHandsFreeActive) {
        setVoiceBanner('Air Wave needs Tune4me APK v2.8 (or tap Mic)', false);
        isHandsFreeActive = false;
        if (hfBtn) hfBtn.classList.remove('active');
    }
}

function openCarMode() {
    if (!carModeOverlay) return;
    isDrivingMode = true;
    document.body.classList.add('driving-mode');
    stopVisualizerLoop();
    applyCarTheme(CAR_THEMES[currentCarThemeIdx].key, false);
    carModeOverlay.classList.add('active');
    if (fullPlayerOverlay) fullPlayerOverlay.classList.remove('open');

    // Claim native Android Bluetooth MediaSession (only on fixed APK v2.3+ without requestAudioFocus)
    if (hasSafeNativeMediaBridge() && typeof window.Tune4meNative.claimBluetoothFocus === 'function') {
        try { window.Tune4meNative.claimBluetoothFocus(); } catch (e) {}
    }
    // Enable zero-battery proximity wave gestures while Driving Mode is active
    if (window.Tune4meNative && typeof window.Tune4meNative.setWaveGesturesEnabled === 'function') {
        try { window.Tune4meNative.setWaveGesturesEnabled(true); } catch (e) {}
    }

    // If nothing is queued yet, load the best playlist for the current time of day
    if (!currentSongId && allSongs.length > 0) {
        const autoVibe = getTimeOfDayDriveVibe();
        startDriveVibePlaylist(autoVibe);
    } else if (currentIndex >= 0) {
        prefetchUpcomingTracks(currentIndex, 3);
    }

    updateCarModeUI();
    lucide.createIcons({ root: carModeOverlay });
}

function closeCarMode() {
    isDrivingMode = false;
    closeCarQueueDrawer();
    document.body.classList.remove('driving-mode');
    if (carModeOverlay) carModeOverlay.classList.remove('active');
    setWakeLock(false);
    if (isHandsFreeActive) setHandsFreeMode(false);
    if (window.Tune4meNative && typeof window.Tune4meNative.setWaveGesturesEnabled === 'function') {
        try { window.Tune4meNative.setWaveGesturesEnabled(false); } catch (e) {}
    }
    if (window.Tune4meNative && typeof window.Tune4meNative.setScreenBrightness === 'function') {
        try { window.Tune4meNative.setScreenBrightness(-1.0); } catch (e) {}
    }
    startVisualizerLoop();
}

const carUpNextBtn = document.getElementById('car-up-next');
const carUpNextLabel = document.getElementById('car-up-next-label');
const carUpNextTitle = document.getElementById('car-up-next-title');
const carLikeBtn = document.getElementById('car-like');
const carQueueBtn = document.getElementById('car-queue-btn');
const carQueueCount = document.getElementById('car-queue-count');
const carQueueDrawer = document.getElementById('car-queue-drawer');
const carQueueDrawerTitle = document.getElementById('car-queue-drawer-title');
const carQueueDrawerList = document.getElementById('car-queue-drawer-list');
const carQueueCloseBtn = document.getElementById('car-queue-close');

function renderCarQueueDrawer() {
    if (!carQueueDrawerList) return;
    if (carQueueDrawerTitle) {
        carQueueDrawerTitle.textContent = activeCarQueueTitle || `Playing Queue (${currentPlaylist.length})`;
    }
    carQueueDrawerList.innerHTML = '';
    if (!currentPlaylist || currentPlaylist.length === 0) {
        carQueueDrawerList.innerHTML = '<div style="color:#94a3b8;text-align:center;padding:24px;">No songs in queue</div>';
        return;
    }
    currentPlaylist.forEach((song, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `car-queue-item ${song.id === currentSongId ? 'active' : ''}`;
        const sub = song.movie && song.movie !== 'Unknown Movie'
            ? `${song.movie} • ${song.artist}`
            : (song.artist || '');
        btn.innerHTML = `
            <img src="${song.thumbnail || 'assets/album_art.png'}" alt="" onerror="this.src='https://cdn-icons-png.flaticon.com/512/26/26437.png'">
            <div class="car-queue-item-info">
                <div class="car-queue-item-title">${idx + 1}. ${song.title}</div>
                <div class="car-queue-item-sub">${sub}</div>
            </div>
        `;
        btn.addEventListener('click', () => {
            playSong(song.id, true);
            closeCarQueueDrawer();
        });
        carQueueDrawerList.appendChild(btn);
    });
}

function openCarQueueDrawer() {
    if (!carQueueDrawer) return;
    renderCarQueueDrawer();
    carQueueDrawer.classList.add('open');
    lucide.createIcons({ root: carQueueDrawer });
}

function closeCarQueueDrawer() {
    if (carQueueDrawer) carQueueDrawer.classList.remove('open');
}

function renderVoiceResultsView(queryLabel, matches) {
    if (!dynamicContent || !matches || matches.length === 0) return;
    clearActiveNav();
    dynamicContent.innerHTML = '';
    const viewHeader = document.createElement('div');
    viewHeader.className = 'view-header';
    viewHeader.innerHTML = `
        <div>
            <h1>Voice Results: "${queryLabel}"</h1>
            <p class="library-subtitle">${matches.length} matching ${matches.length === 1 ? 'song' : 'songs'}</p>
        </div>
        <button class="play-all-btn primary" id="global-play-voice">
            <i data-lucide="play-circle"></i> Play All
        </button>
    `;
    dynamicContent.appendChild(viewHeader);
    document.getElementById('global-play-voice').addEventListener('click', () => {
        currentPlaylist = matches;
        playSong(matches[0].id, true);
    });
    dynamicContent.appendChild(createSection('', matches, matches));
    lucide.createIcons({ root: viewHeader });
}

function updateCarModeUI() {
    if (!carModeOverlay || !carModeOverlay.classList.contains('active')) return;
    
    const song = allSongs.find(s => s.id === currentSongId);
    if (song) {
        if (carTitle) carTitle.textContent = song.title;
        if (carArtist) carArtist.textContent = song.movie && song.movie !== 'Unknown Movie'
            ? `${song.movie} • ${song.artist}`
            : (song.artist || 'Unknown Artist');
        if (carArt) carArt.src = song.thumbnail || 'assets/album_art.png';
    }

    // Update "Up Next" bar & Queue count badge
    if (carQueueCount) carQueueCount.textContent = String(currentPlaylist.length || 0);
    if (carUpNextLabel) {
        carUpNextLabel.textContent = (currentPlaylist.length > 0 && currentIndex >= 0)
            ? `NEXT (${currentIndex + 1}/${currentPlaylist.length})`
            : 'UP NEXT';
    }
    if (carUpNextTitle && currentPlaylist.length > 1 && currentIndex >= 0) {
        const nextSong = currentPlaylist[(currentIndex + 1) % currentPlaylist.length];
        carUpNextTitle.textContent = nextSong
            ? `${nextSong.title}${nextSong.movie && nextSong.movie !== 'Unknown Movie' ? ' • ' + nextSong.movie : ''}`
            : '—';
    } else if (carUpNextTitle) {
        carUpNextTitle.textContent = '—';
    }

    if (carQueueDrawer && carQueueDrawer.classList.contains('open')) {
        renderCarQueueDrawer();
    }

    // Update Like button in Driving Mode
    if (carLikeBtn && currentSongId) {
        const liked = getLikedSongs().includes(currentSongId);
        carLikeBtn.classList.toggle('liked', liked);
    }

    if (carShuffleBtn) carShuffleBtn.classList.toggle('active', isShuffle);
    if (carRepeatBtn) {
        carRepeatBtn.classList.toggle('active', repeatMode > 0);
        const icon = carRepeatBtn.querySelector('i');
        if (icon) {
            icon.setAttribute('data-lucide', repeatMode === 2 ? 'repeat-1' : 'repeat');
            lucide.createIcons({ root: carRepeatBtn });
        }
    }
    if (carWakeLockBtn) carWakeLockBtn.classList.toggle('active', isWakeLockDesired);
}

if (btnDrivingModeTop) btnDrivingModeTop.addEventListener('click', openCarMode);
if (navDrivingMode) navDrivingMode.addEventListener('click', (e) => { e.preventDefault(); openCarMode(); });
if (fpCarModeBtn) fpCarModeBtn.addEventListener('click', openCarMode);
if (carModeExitBtn) carModeExitBtn.addEventListener('click', closeCarMode);
if (carUpNextBtn) carUpNextBtn.addEventListener('click', playNext);
if (carQueueBtn) carQueueBtn.addEventListener('click', openCarQueueDrawer);
if (carQueueCloseBtn) carQueueCloseBtn.addEventListener('click', closeCarQueueDrawer);
if (carLikeBtn) carLikeBtn.addEventListener('click', () => {
    if (currentSongId) {
        toggleLike(currentSongId);
        updateCarModeUI();
    }
});

const carHandsFreeBtn = document.getElementById('car-handsfree-btn');
const carThemeBtn = document.getElementById('car-theme-btn');
if (carHandsFreeBtn) carHandsFreeBtn.addEventListener('click', () => setHandsFreeMode(!isHandsFreeActive));
if (carThemeBtn) carThemeBtn.addEventListener('click', cycleCarTheme);

function controlDriveVolume(action, percent = null) {
    if (percent !== null) {
        const clamped = Math.max(0, Math.min(100, percent));
        if (window.Tune4meNative && typeof window.Tune4meNative.setVolumePercent === 'function') {
            try { window.Tune4meNative.setVolumePercent(clamped); } catch (e) {}
        }
        audio.volume = clamped / 100;
        isMuted = clamped === 0;
        updateVolumeUI();
        setVoiceBanner(`✓ Volume ${clamped}%`, false);
        return;
    }

    if (window.Tune4meNative && typeof window.Tune4meNative.adjustMediaVolume === 'function') {
        try { window.Tune4meNative.adjustMediaVolume(action); } catch (e) {}
    }

    if (action === 'up') {
        isMuted = false;
        audio.volume = Math.min(1, audio.volume + 0.15);
        setVoiceBanner(`✓ Volume Up`, false);
    } else if (action === 'down') {
        audio.volume = Math.max(0.05, audio.volume - 0.15);
        setVoiceBanner(`✓ Volume Down`, false);
    } else if (action === 'max') {
        isMuted = false;
        audio.volume = 1.0;
        setVoiceBanner(`✓ Max Volume`, false);
    } else if (action === 'half') {
        isMuted = false;
        audio.volume = 0.5;
        setVoiceBanner(`✓ Volume 50%`, false);
    } else if (action === 'low') {
        isMuted = false;
        audio.volume = 0.25;
        setVoiceBanner(`✓ Low Volume`, false);
    } else if (action === 'mute') {
        if (!isMuted) previousVolume = audio.volume || 1.0;
        audio.volume = 0;
        isMuted = true;
        setVoiceBanner(`✓ Muted`, false);
    } else if (action === 'unmute') {
        audio.volume = previousVolume || 0.8;
        isMuted = false;
        setVoiceBanner(`✓ Unmuted`, false);
    }
    updateVolumeUI();
}

function brightenCarScreenNow() {
    if (isWakeLockDesired) {
        setWakeLock(false);
    }
    document.body.classList.remove('driving-dim', 'dim-peek');
    if (window.Tune4meNative && typeof window.Tune4meNative.setScreenBrightness === 'function') {
        try { window.Tune4meNative.setScreenBrightness(1.0); } catch (e) {}
    }
}

// Blind Driving Gestures: Swipe Left/Right = Track, Swipe Up/Down = Volume, Double-Tap Card = Play/Pause
if (carModeOverlay) {
    let swipeStartX = 0;
    let swipeStartY = 0;
    carModeOverlay.addEventListener('touchstart', (e) => {
        if (e.target.closest('#car-vibe-strip') || e.target.closest('#car-progress-bg') || e.target.closest('#car-queue-drawer')) {
            swipeStartX = 0;
            return;
        }
        swipeStartX = e.touches[0].clientX;
        swipeStartY = e.touches[0].clientY;
    }, { passive: true });
    carModeOverlay.addEventListener('touchend', (e) => {
        if (!swipeStartX) return;
        const dx = e.changedTouches[0].clientX - swipeStartX;
        const dy = e.changedTouches[0].clientY - swipeStartY;
        swipeStartX = 0;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0) playNext();
            else playPrev();
        } else if (Math.abs(dy) > 75 && Math.abs(dy) > Math.abs(dx) * 1.4) {
            if (dy < 0) controlDriveVolume('up');
            else controlDriveVolume('down');
        }
    }, { passive: true });

    const swipeZone = document.getElementById('car-swipe-zone');
    if (swipeZone) {
        let lastCardTap = 0;
        swipeZone.addEventListener('touchend', () => {
            const now = Date.now();
            if (now - lastCardTap < 320) {
                lastCardTap = 0;
                togglePlayPause();
                setVoiceBanner(audio.paused ? '✓ Paused' : '✓ Playing', false);
            } else {
                lastCardTap = now;
            }
        }, { passive: true });
    }
}

// Quick Drive Vibe switcher inside Driving Mode
if (carVibeStrip) {
    carVibeStrip.querySelectorAll('.car-vibe-pill').forEach(btn => {
        btn.addEventListener('click', () => startDriveVibePlaylist(btn.dataset.vibe));
    });
}

// Car Mode Controls
if (carPlayBtn) carPlayBtn.addEventListener('click', togglePlayPause);
if (carPrevBtn) carPrevBtn.addEventListener('click', playPrev);
if (carNextBtn) carNextBtn.addEventListener('click', playNext);
if (carShuffleBtn) carShuffleBtn.addEventListener('click', () => {
    isShuffle = !isShuffle;
    updateControlStyles();
    updateCarModeUI();
    savePlaybackState();
});
if (carRepeatBtn) carRepeatBtn.addEventListener('click', () => {
    repeatMode = (repeatMode + 1) % 3;
    updateControlStyles();
    updateCarModeUI();
    savePlaybackState();
});
if (carWakeLockBtn) carWakeLockBtn.addEventListener('click', () => {
    setWakeLock(!isWakeLockDesired);
});

// Car Mode Progress Bar — tap to seek
if (carProgressBg) {
    carProgressBg.addEventListener('click', (e) => {
        if(!currentSongId || !audio.duration) return;
        const rect = carProgressBg.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        audio.currentTime = (clickX / rect.width) * audio.duration;
        savePlaybackState();
    });
}

// ============================================
// CAR AUDIO QUALITY EQ & LOUDNESS LEVELER
// ============================================
const carEqBtn = document.getElementById('car-eq');
const carEqLabel = document.getElementById('car-eq-label');
const EQ_MODES = ['Eco', 'Car Bass', 'Vocal HD'];
let currentEqIdx = 0; // Default: Eco (hardware audio offload, zero heat)
let eqLowFilter = null;
let eqMidFilter = null;
let eqHighFilter = null;
let eqCompressor = null;
let eqWired = false;

function ensureEqChain() {
    if (eqWired) return true;
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (!source) {
            source = audioCtx.createMediaElementSource(audio);
        }
        eqLowFilter = audioCtx.createBiquadFilter();
        eqLowFilter.type = 'lowshelf';
        eqLowFilter.frequency.value = 110;

        eqMidFilter = audioCtx.createBiquadFilter();
        eqMidFilter.type = 'peaking';
        eqMidFilter.frequency.value = 2200;
        eqMidFilter.Q.value = 1.1;

        eqHighFilter = audioCtx.createBiquadFilter();
        eqHighFilter.type = 'highshelf';
        eqHighFilter.frequency.value = 4800;

        // Subtle loudness leveling so 1960s classics & modern songs play at balanced car volume
        eqCompressor = audioCtx.createDynamicsCompressor();
        eqCompressor.threshold.value = -18;
        eqCompressor.knee.value = 24;
        eqCompressor.ratio.value = 3;
        eqCompressor.attack.value = 0.005;
        eqCompressor.release.value = 0.2;

        try { source.disconnect(); } catch (e) {}
        if (analyser) {
            source.connect(eqLowFilter);
            eqLowFilter.connect(eqMidFilter);
            eqMidFilter.connect(eqHighFilter);
            eqHighFilter.connect(eqCompressor);
            eqCompressor.connect(analyser);
            analyser.connect(audioCtx.destination);
        } else {
            source.connect(eqLowFilter);
            eqLowFilter.connect(eqMidFilter);
            eqMidFilter.connect(eqHighFilter);
            eqHighFilter.connect(eqCompressor);
            eqCompressor.connect(audioCtx.destination);
        }
        eqWired = true;
        return true;
    } catch (e) {
        return false;
    }
}

function applyEqMode(mode) {
    if (carEqLabel) carEqLabel.textContent = mode === 'Eco' ? 'EQ: Eco' : mode;
    if (carEqBtn) carEqBtn.classList.toggle('active', mode !== 'Eco');

    if (mode === 'Eco' && !eqWired) return; // Zero WebAudio overhead when untouched
    if (!ensureEqChain()) return;
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();

    if (mode === 'Eco') {
        eqLowFilter.gain.value = 0;
        eqMidFilter.gain.value = 0;
        eqHighFilter.gain.value = 0;
    } else if (mode === 'Car Bass') {
        eqLowFilter.gain.value = 5.0;
        eqMidFilter.gain.value = 0.5;
        eqHighFilter.gain.value = 2.5;
    } else if (mode === 'Vocal HD') {
        eqLowFilter.gain.value = 2.0;
        eqMidFilter.gain.value = 3.5;
        eqHighFilter.gain.value = 2.5;
    }
}

if (carEqBtn) {
    carEqBtn.addEventListener('click', () => {
        currentEqIdx = (currentEqIdx + 1) % EQ_MODES.length;
        applyEqMode(EQ_MODES[currentEqIdx]);
    });
}

// ============================================
// HANDS-FREE DRIVING VOICE COMMANDS
// ============================================
const carVoiceBtn = document.getElementById('car-voice-btn');
const carVoiceLabel = document.getElementById('car-voice-label');
let voiceResetTimer = null;

let lastVoiceWasTamil = false;

function speakVoiceAck(bannerMsg) {
    if (!window.Tune4meNative || typeof window.Tune4meNative.speakConfirmation !== 'function') return;
    if (!bannerMsg || !bannerMsg.startsWith('✓')) return;
    const clean = bannerMsg.replace(/^✓\s*/, '').trim();
    const low = clean.toLowerCase();
    let spoken = '';

    if (lastVoiceWasTamil) {
        if (low === 'next song') spoken = 'Seri, adutha paattu poduren';
        else if (low === 'previous song') spoken = 'Seri, munthaya paattu poduren';
        else if (low === 'paused') spoken = 'Seri, paattu niruththitten';
        else if (low === 'playing') spoken = 'Seri, paattu poduren';
        else if (low === 'volume up') spoken = 'Satham ethuren';
        else if (low === 'volume down') spoken = 'Satham kuraikkiren';
        else if (low === 'max volume') spoken = 'Full satham vachitten';
        else if (low === 'muted') spoken = 'Mute pannitten';
        else if (low === 'unmuted') spoken = 'Satham on pannitten';
        else if (low === 'screen brightened') spoken = 'Screen velicham ethitten';
        else if (low === 'dim mode on') spoken = 'Night drive-ku screen dim pannitten';
        else if (low === 'updated favorites') spoken = 'Favorites-la save pannitten';
        else if (low === 'shuffle on') spoken = 'Shuffle on pannitten';
        else if (low === 'shuffle off') spoken = 'Shuffle off pannitten';
        else if (low.includes('turning off driving mode')) spoken = 'Seri, driving mode off pannuren. Safe-aa drive pannunga!';
        else if (low.includes('tune4me on')) spoken = 'Vanakkam, paattu poduren';
        else if (low.startsWith('roadsafe:')) {
            const dest = clean.replace(/^roadsafe:\s*/i, '').trim();
            spoken = dest
                ? `Honda City low ground clearance-ku night drive-la main NH highway choose pannunga, interior shortcut avoid pannunga. ${dest}-ku main route and traffic Google Maps-la kaamikkiren, safe-aa drive pannunga`
                : 'Honda City low ground clearance-ku night drive-la main highway choose pannunga, unlit interior shortcut avoid pannunga. Safe-aa drive pannunga';
        } else if (low.startsWith('roadcond:')) {
            const dest = clean.replace(/^roadcond:\s*/i, '').trim();
            const fuelNote = carFuelRangeKm > 0
                ? (carFuelRangeKm < 100 ? ` Fuel range ${carFuelRangeKm} km thaan irukku, mudhalla highway diesel bunk-la fill pannunga.` : ` Fuel range ${carFuelRangeKm} km comfortable-aa irukku.`)
                : ' Fuel range evalo km irukku-nu sollunga, diesel stop plan pannalam.';
            spoken = `Honda City 2014 diesel low ground clearance-ku main highway road best-aa irukkum, village speed breakers-la slow-aa cross-aa ponga.${fuelNote}` + (dest ? ` ${dest}-ku live traffic route kaamikkiren` : '');
        } else if (low.startsWith('tourist:')) {
            const fuelNote = carFuelRangeKm > 0
                ? (carFuelRangeKm < 100 ? ` Fuel range ${carFuelRangeKm} km kammiya irukku, vazhila diesel bunk-la fill pannunga.` : '')
                : ' Fuel range evalo km irukku-nu sollunga, athukku etha maari suggest pannuren.';
            spoken = `Honda City low ground clearance-ku main road access irukkura top rated tourist spots Google Maps-la kaamikkiren.${fuelNote}`;
        } else if (low.startsWith('fuelset:')) {
            const km = clean.replace(/^fuelset:\s*/i, '').trim();
            const kmNum = parseInt(km, 10) || 0;
            spoken = kmNum < 100
                ? `Diesel range ${kmNum} km save pannitten. Range kammiya irukku, pakkathula highway diesel bunk Google Maps-la kaamikkiren`
                : `Super, diesel range ${kmNum} km save pannitten. Long drive-ku comfortable-aa irukku!`;
        } else if (low.startsWith('mapopen:')) {
            const dest = clean.replace(/^mapopen:\s*/i, '').trim();
            spoken = dest ? `Seri, ${dest}-ku live navigation on pannuren` : 'Seri, Google Maps open pannuren';
        } else if (low.startsWith('mapclose:')) {
            spoken = 'Seri, Tune4me driving screen-la irukkom';
        } else if (low.startsWith('homelearn:')) {
            const place = clean.replace(/^homelearn:\s*/i, '').trim();
            spoken = `Seri, unga veedu ${place}-nu remember pannitten. Next time veetukku map kaami-nu sonna pothum`;
        } else if (low.startsWith('food:')) {
            const target = clean.replace(/^food:\s*/i, '').trim();
            spoken = `Seri, intha oorla top rated ${target} Google Maps-la kaamikkiren`;
        } else if (low.startsWith('distance:')) {
            const dest = clean.replace(/^distance:\s*/i, '').trim();
            const fuelNote = (carFuelRangeKm === 0 && /petrol|diesel|fuel|bunk|pump/i.test(dest))
                ? ' Fuel range evalo km irukku-nu sollunga, save pannikkiren.'
                : '';
            spoken = `Seri, ${dest} evalo dhooram-nu Google Maps-la kaamikkiren.${fuelNote}`;
        } else if (low.startsWith('altroute:')) {
            const dest = clean.replace(/^altroute:\s*/i, '').trim();
            spoken = `Seri, Honda City-ku safe-aana main road alternative routes ${dest}-ku kaamikkiren`;
        } else if (low.startsWith('map:')) {
            const dest = clean.replace(/^map:\s*/i, '').trim();
            const fuelPrompt = carFuelRangeKm === 0
                ? ' Fuel range evalo km irukku-nu sollunga, diesel stop plan pannalam.'
                : (carFuelRangeKm < 100 ? ` Fuel range ${carFuelRangeKm} km thaan irukku, vazhila diesel fill pannunga.` : '');
            spoken = `Seri, ${dest}-ku Google Maps open pannuren.${fuelPrompt}`;
        } else if (low.startsWith('theme:')) spoken = clean.replace(/^theme:\s*/i, '') + ' theme maathitten';
        else if (low.startsWith('playing ')) {
            const target = clean.replace(/^playing\s+/i, '').replace(/\s*\(\d+\s+songs?\)/i, '').replace(/["']/g, '').trim();
            spoken = `Seri, ${target} paattu poduren`;
        } else if (/^(morning|afternoon|night|solo|retro|mass|chill)/i.test(clean)) {
            spoken = `Seri, ${clean} poduren`;
        } else {
            spoken = clean.replace(/["']/g, '');
        }
    } else {
        if (low === 'next song') spoken = 'Sure, playing the next song';
        else if (low === 'previous song') spoken = 'Going back to the previous song';
        else if (low === 'paused') spoken = 'Got it, paused';
        else if (low === 'playing') spoken = 'Resuming your music';
        else if (low === 'volume up') spoken = 'Turning it up';
        else if (low === 'volume down') spoken = 'Lowering the volume';
        else if (low === 'max volume') spoken = 'Volume all the way up';
        else if (low === 'muted') spoken = 'Muted for you';
        else if (low === 'unmuted') spoken = 'Sound is back on';
        else if (low === 'screen brightened') spoken = 'Brightening the screen';
        else if (low === 'dim mode on') spoken = 'Dimming the screen for night driving';
        else if (low === 'updated favorites') spoken = 'Saved to your favorites';
        else if (low === 'shuffle on') spoken = 'Shuffle is on';
        else if (low === 'shuffle off') spoken = 'Shuffle is off';
        else if (low.includes('turning off driving mode')) spoken = 'Alright, turning off driving mode. Drive safe!';
        else if (low.includes('tune4me on')) spoken = 'Welcome back, playing your music';
        else if (low.startsWith('roadsafe:')) {
            const dest = clean.replace(/^roadsafe:\s*/i, '').trim();
            spoken = dest
                ? `For your Honda City low ground clearance at night, stick to well-lit main highways and avoid rural shortcuts. Showing live route and traffic to ${dest} on Google Maps. Drive safe!`
                : 'For your Honda City low ground clearance at night, stick to well-lit main highways and avoid unlit rural shortcuts. Drive safe!';
        } else if (low.startsWith('roadcond:')) {
            const dest = clean.replace(/^roadcond:\s*/i, '').trim();
            const fuelNote = carFuelRangeKm > 0
                ? (carFuelRangeKm < 100 ? ` Your diesel range is low at ${carFuelRangeKm} km, please refuel on the highway first.` : ` Your diesel range of ${carFuelRangeKm} km looks good.`)
                : ' Tell me your current fuel range in km so I can plan highway diesel stops.';
            spoken = `For your 2014 Honda City Diesel, stick to main highways and take tall speed breakers slowly at an angle.${fuelNote}` + (dest ? ` Showing live route to ${dest}.` : '');
        } else if (low.startsWith('tourist:')) {
            const fuelNote = carFuelRangeKm === 0 ? ' Tell me your fuel range in km so I can factor in diesel stops.' : '';
            spoken = `Showing top rated, paved-road tourist spots suitable for your Honda City low ground clearance on Google Maps.${fuelNote}`;
        } else if (low.startsWith('fuelset:')) {
            const km = clean.replace(/^fuelset:\s*/i, '').trim();
            const kmNum = parseInt(km, 10) || 0;
            spoken = kmNum < 100
                ? `Saved ${kmNum} km diesel range. That is getting low, showing nearest highway diesel pumps on Google Maps.`
                : `Saved ${kmNum} km diesel range. You are all set for a smooth drive!`;
        } else if (low.startsWith('mapopen:')) {
            const dest = clean.replace(/^mapopen:\s*/i, '').trim();
            spoken = dest ? `Starting live navigation to ${dest}` : 'Opening Google Maps';
        } else if (low.startsWith('mapclose:')) {
            spoken = 'Back on Tune4me driving mode';
        } else if (low.startsWith('homelearn:')) {
            const place = clean.replace(/^homelearn:\s*/i, '').trim();
            spoken = `Got it, I remembered your home as ${place}`;
        } else if (low.startsWith('food:')) {
            const target = clean.replace(/^food:\s*/i, '').trim();
            spoken = `Showing top rated ${target} nearby on Google Maps`;
        } else if (low.startsWith('distance:')) {
            const dest = clean.replace(/^distance:\s*/i, '').trim();
            spoken = `Checking how far ${dest} is on Google Maps`;
        } else if (low.startsWith('altroute:')) {
            const dest = clean.replace(/^altroute:\s*/i, '').trim();
            spoken = `Showing safer main-road alternate routes to ${dest} for your Honda City`;
        } else if (low.startsWith('map:')) {
            const dest = clean.replace(/^map:\s*/i, '').trim();
            const fuelPrompt = carFuelRangeKm === 0
                ? ' What is your current fuel range in km?'
                : (carFuelRangeKm < 100 ? ` Heads up, fuel range is only ${carFuelRangeKm} km.` : '');
            spoken = `Opening Google Maps to ${dest}.${fuelPrompt}`;
        } else if (low.startsWith('theme:')) spoken = 'Switching to ' + clean.replace(/^theme:\s*/i, '');
        else if (low.startsWith('playing ')) {
            const isPlural = /\(\d+\s+songs\)/i.test(clean);
            const target = clean.replace(/^playing\s+/i, '').replace(/\s*\(\d+\s+songs?\)/i, '').replace(/["']/g, '').trim();
            spoken = isPlural ? `Sure, playing ${target} songs` : `Sure, playing ${target}`;
        } else if (/^(morning|afternoon|night|solo|retro|mass|chill)/i.test(clean)) {
            spoken = `Putting on ${clean}`;
        } else {
            spoken = clean.replace(/["']/g, '');
        }
    }

    try { window.Tune4meNative.speakConfirmation(spoken); } catch (e) {}
}

function setVoiceBanner(msg, listening = false) {
    if (!carVoiceBtn || !carVoiceLabel) return;
    carVoiceBtn.classList.toggle('listening', listening);
    carVoiceLabel.textContent = msg;
    if (!listening && msg && msg.startsWith('✓')) {
        speakVoiceAck(msg);
    }
    if (voiceResetTimer) clearTimeout(voiceResetTimer);
    if (!listening) {
        voiceResetTimer = setTimeout(() => {
            if (carVoiceLabel) {
                carVoiceLabel.textContent = isHandsFreeActive
                    ? 'Ready • Say "Hey Tune" anytime'
                    : 'Say "Hey Tune" or Tap Mic (Vol, Mute, Brighten, Song...)';
            }
        }, 3500);
    }
}

window.__tune4meHandsFreeStatus = function(enabled, message) {
    isHandsFreeActive = !!enabled;
    const hfBtn = document.getElementById('car-handsfree-btn');
    if (hfBtn) hfBtn.classList.toggle('active', isHandsFreeActive);
    if (message) setVoiceBanner(message, false);
};

window.__tune4meGesture = function(gesture) {
    if (gesture === 'wave_voice') {
        brightenDimTemporarily();
        startDrivingVoiceCommand();
    } else if (gesture === 'wave_next') {
        brightenDimTemporarily();
        playNext();
        setVoiceBanner('✓ Wave ×2: Next song', false);
    } else if (gesture === 'wave_play_pause') {
        brightenDimTemporarily();
        togglePlayPause();
        setVoiceBanner(audio.paused ? '✓ Wave Hold: Paused' : '✓ Wave Hold: Playing', false);
    } else if (gesture === 'wake_word_ready') {
        brightenDimTemporarily();
        setVoiceBanner('Hey Tune listening... say a command', true);
    }
};

// Convert Tamil Unicode script (தமிழ்) to phonetic Latin so both Tamil & English/Tanglish match seamlessly
function tamilToLatin(input) {
    if (!input || !/[\u0B80-\u0BFF]/.test(input)) return input || '';
    const vowels = {
        'அ':'a','ஆ':'aa','இ':'i','ஈ':'ee','உ':'u','ஊ':'oo',
        'எ':'e','ஏ':'e','ஐ':'ai','ஒ':'o','ஓ':'o','ஔ':'au'
    };
    const consonants = {
        'க':'k','ங':'ng','ச':'s','ஜ':'j','ஞ':'nj','ட':'t','ண':'n',
        'த':'th','ந':'n','ன':'n','ப':'p','ம':'m','ய':'y','ர':'r',
        'ற':'r','ல':'l','ள':'l','ழ':'zh','வ':'v','ஷ':'sh','ஸ':'s','ஹ':'h'
    };
    const vowelSigns = {
        '\u0BBE':'aa','\u0BBF':'i','\u0BC0':'ee','\u0BC1':'u','\u0BC2':'oo',
        '\u0BC6':'e','\u0BC7':'e','\u0BC8':'ai','\u0BCA':'o','\u0BCB':'o',
        '\u0BCC':'au','\u0BCD':''
    };
    let out = '';
    const chars = Array.from(input);
    for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (vowels[ch]) {
            out += vowels[ch];
        } else if (consonants[ch]) {
            const next = chars[i + 1];
            if (next && Object.prototype.hasOwnProperty.call(vowelSigns, next)) {
                out += consonants[ch] + vowelSigns[next];
                i++;
            } else {
                out += consonants[ch] + 'a';
            }
        } else if (ch === 'ஃ') {
            out += 'h';
        } else {
            out += ch;
        }
    }
    return out;
}

const CAR_PROFILE = {
    model: 'Honda City 2014 Diesel',
    groundClearanceMm: 165,
    lowGroundClearance: true,
    fuelType: 'diesel'
};
let lastNavDestination = localStorage.getItem('tuneit_last_nav_dest') || '';
let carFuelRangeKm = parseInt(localStorage.getItem('tuneit_fuel_range_km') || '0', 10) || 0;
let savedHomePlace = localStorage.getItem('tuneit_home_place') || '';

function recordVoiceLearning(phrase, intent) {
    try {
        const hist = JSON.parse(localStorage.getItem('tuneit_voice_memory') || '[]');
        hist.unshift({ phrase, intent, ts: Date.now() });
        localStorage.setItem('tuneit_voice_memory', JSON.stringify(hist.slice(0, 60)));
    } catch (e) {}
}

function parseMapVoiceCommand(text) {
    const isAltRoute = /\b(short\s*cut|shortcut|alternat(?:e|ive)\s*route|other\s*route|another\s*route|better\s*road|good\s*road|nalla\s*road|vera\s*vazhi|veru\s*vazhi|vera\s*road|veru\s*ethanchum|veru\s*ethachum|vera\s*ethachum|traffic)\b/.test(text);
    const isDistance = /\b(evalo\s*dhooram|evalo\s*thooram|evlo\s*dhooram|evlo\s*thooram|evvalavu\s*thooram|dhooram|thooram|how\s*far|distance|eta|how\s*long)\b/.test(text);
    const isPoi = /\b(petrol\s*pump|petrol\s*bunk|diesel\s*pump|diesel\s*bunk|fuel\s*station|gas\s*station|ev\s*charger|charging\s*station|hospital|pharmacy|medical|restaurant|hotel|tea\s*kadai|tea\s*shop|coffee\s*shop|toll\s*plaza|toll|atm|mechanic|puncture\s*shop|restroom|toilet)\b/.test(text);
    const isMapIntent = isAltRoute || isDistance || isPoi || /\b(map|maps|google\s*map|google\s*maps|mep|navigate|navigation|directions?|route|vazhi|vali|way\s*to|take\s*me\s*to|go\s*to|drive\s*to|nearest|nearby|pakathula|pakkathula|pakkaththula)\b/.test(text);
    if (!isMapIntent) return null;

    // Handle "take me home" / "veetukku map kaami" using learned home place
    if (savedHomePlace && /\b(home|veetukku|veettukku|veedu)\b/.test(text)) {
        return { destination: savedHomePlace, isNearby: false, isAltRoute, isDistance };
    }

    const isNearby = !isAltRoute && (isPoi || /\b(nearest|nearby|near\s*me|pakathula|pakkathula|pakkaththula)\b/.test(text));

    // Strip English, Tanglish & Tamil navigation wrapper phrases to isolate the destination cleanly
    let dest = text
        .replace(/\b(from\s+here|here\s+to|ingirundhu|ingiurunthu|ingirunthu|ingkirunthu|inkirunthu|inga\s*irundhu|inga\s*irunthu|starting\s+from\s+here)\b/g, ' ')
        .replace(/\b(open|show|start|give|find|search|please|me|the|a|an|for|to|in|on|is|are|there|any|other|another|better|good|alternate|alternative|how|far|long|distance|eta)\b/g, ' ')
        .replace(/\b(google\s*maps?|maps?|mep|navigation|navigate|directions?|route|routes|road|roads|short\s*cut|shortcut|traffic|way|take|go|drive)\b/g, ' ')
        .replace(/\b(nearest|nearby|near|pakathula|pakkathula|pakkaththula)\b/g, ' ')
        .replace(/\b(kaami|kaamunga|kaattu|kaattunga|vazhi|vali|podu|potu|podunga|potunga|poganum|ponum|po|la|ku|kku|veru|vera|ethanchum|ethachum|edhavadhu|nalla|irukka|iruka|irukkaa|innom|innum|evalo|evlo|evvalavu|dhooram|thooram|dhoram|irukku|engirukku|enga|enna)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    // For Honda City 2014 Diesel, prefer Highway Diesel Pumps when searching fuel
    if (isNearby && /\b(petrol|fuel|gas)\b/i.test(dest) && !/\bdiesel\b/i.test(dest)) {
        dest = 'highway diesel petrol bunk';
    }

    if ((!dest || dest.length < 2) && (isAltRoute || isDistance) && lastNavDestination) {
        return { destination: lastNavDestination, isNearby: false, isAltRoute, isDistance };
    }
    if (!dest || dest.length < 2) return null;

    const prettyDest = dest.replace(/\b\w/g, c => c.toUpperCase());
    return { destination: prettyDest, isNearby, isAltRoute, isDistance };
}

function launchVoiceNavigation(destination, isNearby, isAltRoute = false) {
    if (!isNearby && destination) {
        lastNavDestination = destination;
        localStorage.setItem('tuneit_last_nav_dest', destination);
    }
    if (isAltRoute) {
        // Open Google Maps route overview so all alternate roads & shortcuts with live traffic ETAs are shown
        const encoded = encodeURIComponent(destination);
        const url = `https://www.google.com/maps/dir/?api=1&destination=${encoded}&travelmode=driving`;
        window.open(url, '_blank');
        return;
    }
    if (window.Tune4meNative && typeof window.Tune4meNative.openMapsNavigation === 'function') {
        try {
            window.Tune4meNative.openMapsNavigation(destination, !!isNearby);
            return;
        } catch (e) {}
    }
    const encoded = encodeURIComponent(destination);
    const url = isNearby
        ? `https://www.google.com/maps/search/?api=1&query=${encoded}`
        : `https://www.google.com/maps/dir/?api=1&destination=${encoded}&travelmode=driving`;
    window.open(url, '_blank');
}

function handleVoiceCommand(rawText) {
    window.__tune4meMediaAction('unduck');
    const originalText = (rawText || '').trim();
    const hasTamilScript = /[\u0B80-\u0BFF]/.test(originalText);
    // Transliterate Tamil Unicode if present, while preserving English/Tanglish
    let text = tamilToLatin(originalText).trim().toLowerCase();
    // Detect if user spoke in Tamil or Tanglish so Tune4me replies in the matching language!
    lastVoiceWasTamil = hasTamilScript || /\b(paattu|pattu|paatu|paadal|podu|potu|pannu|pannunga|satham|saththam|adutha|atuththa|munthaya|niruthu|niruththu|maathu|velicham|velissam|iruttu|pazhaya|pazhaiya|kuthu|kuththu|kaalai|madhiyam|iravu|romba|kekala|theriyala|semma|veetukku|vendam|kammi|kurai|ethu|kootu|pidichirukku|moodu|ingirundhu|ingiurunthu|ingirunthu|kaami|vazhi|vali|valila|pora|pakathula|pakkathula|intha|indha|itha|irukka|irukumma|irukuma|ethanchum|ethachum|evalo|evlo|dhooram|thooram|innom|innum|sappuda|sapda|saapda|saapadu|oorla|naall|nalla|nalls|nallairuukkum|sollu|vai|via|enna|veedu)\b/.test(text);

    // Strip wake-word prefixes (English, Tanglish & Tamil variants)
    text = text.replace(/^(hey|hay|he|ok|okay|hi|hello|a)\s+(tune4me|tune\s*for\s*me|tune\s*it|tune\s*me|tune|toon|june|tube|twin|soon|tume)\b[\s,]*/i, '')
               .replace(/^(tune4me|tune\s*for\s*me|tune\s*it|tune\s*me|tune)\b[\s,]*/i, '')
               .trim();
    if (!text) {
        setVoiceBanner(isHandsFreeActive ? 'Ready • Say "Hey Tune"' : 'Tap Mic or say "Hey Tune"', false);
        return;
    }

    // 1. Learn / save Home location ("remember home is Trichy", "en veedu Aranthangi")
    const homeLearnMatch = text.match(/\b(?:remember\s+home\s+(?:is\s+)?|save\s+home\s+(?:as\s+)?|en\s+veedu\s+|my\s+home\s+is\s+)(.+)$/);
    if (homeLearnMatch && homeLearnMatch[1].trim().length >= 2) {
        savedHomePlace = homeLearnMatch[1].trim().replace(/\b\w/g, c => c.toUpperCase());
        localStorage.setItem('tuneit_home_place', savedHomePlace);
        recordVoiceLearning(originalText, 'homelearn');
        setVoiceBanner(`✓ HomeLearn: ${savedHomePlace}`, false);
        return;
    }

    // 2. Save diesel fuel range in km ("fuel range 120 km", "diesel 80 km", "range 200")
    const fuelRangeMatch = text.match(/\b(?:fuel\s*range|diesel\s*range|diesel|fuel|range)\s*(?:is\s*|around\s*|about\s*)?(\d{2,4})\s*(?:km|kms|kilometer|kilometers)?\b/)
        || text.match(/\b(\d{2,4})\s*(?:km|kms)\s*(?:fuel|diesel|range)\b/);
    if (fuelRangeMatch) {
        carFuelRangeKm = parseInt(fuelRangeMatch[1], 10) || 0;
        localStorage.setItem('tuneit_fuel_range_km', String(carFuelRangeKm));
        recordVoiceLearning(originalText, 'fuelset');
        setVoiceBanner(`✓ FuelSet: ${carFuelRangeKm}`, false);
        if (carFuelRangeKm > 0 && carFuelRangeKm < 100) {
            setTimeout(() => launchVoiceNavigation('highway diesel petrol bunk', true, false), 1400);
        }
        return;
    }

    // 3. Map Close / Exit Map ("map close pannu", "exit map", "close map")
    if (/\b(map\s*close|close\s*map|exit\s*map|map\s*moodu|map\s*off)\b/.test(text) || /^exit\s*it$/.test(text)) {
        recordVoiceLearning(originalText, 'mapclose');
        setVoiceBanner('✓ MapClose:', false);
        return;
    }

    // 4. Map On / Start Navigation ("map on la vai", "map on la via", "navigation sollu", "open map")
    if (/\b(map\s*on\s*la|map\s*on\b|open\s*map|navigation\s*sollu|start\s*navigation)\b/.test(text)) {
        const dest = lastNavDestination || savedHomePlace || '';
        recordVoiceLearning(originalText, 'mapopen');
        setVoiceBanner(`✓ MapOpen: ${dest}`, false);
        setTimeout(() => {
            if (dest) launchVoiceNavigation(dest, false, false);
            else launchVoiceNavigation('nearby highway', true, false);
        }, 700);
        return;
    }

    // 5. Tourist spots along the way (with Honda City 2014 Diesel low-ground-clearance + fuel awareness)
    if (/\b(tourist|sightseeing|visiting\s*place|places\s*to\s*visit|attractions?|pora\s*valila|pora\s*vazhila|on\s*the\s*way)\b/.test(text) && /\b(tourist|spot|place|sightseeing|attraction|rated|temple|beach|viewpoint)\b/.test(text)) {
        const query = lastNavDestination
            ? `top rated tourist places near ${lastNavDestination}`
            : 'top rated tourist attractions near me';
        recordVoiceLearning(originalText, 'tourist');
        setVoiceBanner(`✓ Tourist: ${lastNavDestination || 'Nearby'}`, false);
        setTimeout(() => launchVoiceNavigation(query, true, false), 1200);
        return;
    }

    // 6. Road quality / Honda City low-ground-clearance check ("road nalla irukumma", "is road good", "potholes")
    if (/\b(road\s*nalla|nalla\s*irukumma|nalla\s*irukuma|road\s*good|road\s*condition|potholes?|speed\s*breakers?|ground\s*clearance)\b/.test(text)) {
        const dest = lastNavDestination || '';
        recordVoiceLearning(originalText, 'roadcond');
        setVoiceBanner(`✓ RoadCond: ${dest}`, false);
        if (dest) {
            setTimeout(() => launchVoiceNavigation(dest, false, true), 1400);
        }
        return;
    }

    // 7. Night driving road safety check (English, Tamil & Tanglish)
    if (/\b(safe|safety|safe\s*aa|safe\s*a|paadhukaappu|pathukappu)\b/.test(text) && /\b(road|route|highway|night|drive|driving|vazhi|intha|indha|this)\b/.test(text)) {
        const dest = lastNavDestination || '';
        recordVoiceLearning(originalText, 'roadsafe');
        setVoiceBanner(`✓ RoadSafe: ${dest}`, false);
        if (dest) {
            setTimeout(() => launchVoiceNavigation(dest, false, true), 1200);
        }
        return;
    }

    // 8. Top-rated restaurants / local famous food voice search
    if (/\b(sappuda|sapda|saapda|saapadu|saappadu|eat|food|dinner|lunch|breakfast|tiffin|biryani|briyani|rated\s*hotels?|best\s*hotels?|good\s*hotels?|best\s*restaurants?|good\s*restaurants?|famous\s*food|oorla)\b/.test(text)) {
        let query = 'top rated restaurants';
        let label = 'restaurants';
        if (/\b(biryani|briyani)\b/.test(text)) { query = 'best rated biryani restaurant'; label = 'biryani hotels'; }
        else if (/\b(veg|vegetarian)\b/.test(text)) { query = 'top rated pure veg restaurant'; label = 'veg hotels'; }
        else if (/\b(tiffin|breakfast|idli|dosa)\b/.test(text)) { query = 'top rated tiffin breakfast restaurant'; label = 'tiffin hotels'; }
        else if (/\b(tea|coffee|snacks)\b/.test(text)) { query = 'best tea coffee shop'; label = 'tea and coffee shops'; }
        else if (/\b(oorla|famous|special|enna)\b/.test(text)) { query = 'best famous local restaurants food'; label = 'famous local hotels'; }
        recordVoiceLearning(originalText, 'food');
        setVoiceBanner(`✓ Food: ${label}`, false);
        setTimeout(() => launchVoiceNavigation(query, true, false), 600);
        return;
    }

    // 9. Voice-commanded Google Maps navigation, distance & alternate routes
    const mapReq = parseMapVoiceCommand(text);
    if (mapReq) {
        const prefix = mapReq.isAltRoute ? 'AltRoute' : (mapReq.isDistance ? 'Distance' : 'Map');
        recordVoiceLearning(originalText, prefix.toLowerCase());
        setVoiceBanner(`✓ ${prefix}: ${mapReq.destination}`, false);
        setTimeout(() => launchVoiceNavigation(mapReq.destination, mapReq.isNearby, mapReq.isAltRoute), 600);
        return;
    }

    const volNumMatch = text.match(/\b(?:volume|satham|saththam|sound)\s*(?:to\s*)?(\d{1,3})\b/);

    if (/\b(turn\s*off|shut\s*down|power\s*off|good\s*night|go\s*to\s*sleep|exit\s*driving|close\s*driving|stop\s*app|off\s*pannu|moodu|mootu|mudichu|veliya\s*po|i\s*am\s*home|im\s*home|we\s*reached|that\s*is\s*enough|thats\s*enough|veetukku\s*vandhachu|veedu\s*vandhachu|veettukku\s*vanthaassu)\b/.test(text)) {
        userPausedExplicitly = true;
        if (!audio.paused) audio.pause();
        setTimeout(() => { if (userPausedExplicitly && !audio.paused) audio.pause(); }, 400);
        setVoiceBanner('✓ Turning off Driving Mode', false);
        if (window.Tune4meNative && typeof window.Tune4meNative.playFeedbackTone === 'function') {
            try { window.Tune4meNative.playFeedbackTone('off'); } catch (e) {}
        }
        setTimeout(() => closeCarMode(), 600);
    } else if (/\b(turn\s*on|wake\s*up|start\s*driving|open\s*driving|on\s*pannu)\b/.test(text)) {
        if (!isDrivingMode) openCarMode();
        brightenCarScreenNow();
        if (audio.paused) togglePlayPause();
        setVoiceBanner('✓ Tune4me On & Playing', false);
    } else if (/\b(unmute|sound\s*on|audio\s*on|satham\s*on|saththam\s*on|satham\s*podu|saththam\s*potu)\b/.test(text)) {
        controlDriveVolume('unmute');
    } else if (/\b(mute|silence|silent|amaithi|amaidhi|satham\s*vendam|saththam\s*ventaam|satham\s*illa|saththam\s*illa|miyoot|miyut)\b/.test(text)) {
        controlDriveVolume('mute');
    } else if (volNumMatch) {
        controlDriveVolume('set', parseInt(volNumMatch[1], 10));
    } else if (/\b(max\s*volume|full\s*volume|maximum\s*volume|full\s*satham|full\s*saththam)\b/.test(text)) {
        controlDriveVolume('max');
    } else if (/\b(half\s*volume|medium\s*volume|paathi\s*satham|paathi\s*saththam)\b/.test(text)) {
        controlDriveVolume('half');
    } else if (/\b(volume\s*up|increase\s*volume|louder|raise\s*volume|turn\s*up|sound\s*up|more\s*volume|can\s*not\s*hear|cant\s*hear|too\s*quiet|too\s*low|boost\s*it|kekala|kekkala|satham\s*ethu|saththam\s*eththu|satham\s*kootu|saththam\s*koottu|satham\s*athigam|saththam\s*athikam|volume\s*ethu|volume\s*kootu|athigam\s*pannu|jasthi\s*pannu|konjam\s*ethu)\b/.test(text)) {
        controlDriveVolume('up');
    } else if (/\b(volume\s*down|decrease\s*volume|softer|quieter|lower\s*volume|turn\s*down|sound\s*down|less\s*volume|low\s*volume|too\s*loud|bit\s*lower|romba\s*satham|rompa\s*saththam|romba\s*loud|satham\s*kurai|saththam\s*kurai|satham\s*kammi|saththam\s*kammi|volume\s*kurai|volume\s*kammi|kammi\s*pannu|kurai|kuraichu)\b/.test(text)) {
        controlDriveVolume('down');
    } else if (/\b(brighten|brighter|full\s*brightness|screen\s*on|lights\s*on|dim\s*off|too\s*dark|can\s*not\s*see|cant\s*see|theriyala|romba\s*iruttu|rompa\s*iruttu|velicham|velissam|velicham\s*ethu|brightness\s*ethu)\b/.test(text)) {
        brightenCarScreenNow();
        setVoiceBanner('✓ Screen Brightened', false);
    } else if (/\b(dim|dark\s*screen|darker|night\s*screen|low\s*brightness|too\s*bright|romba\s*velicham|rompa\s*velissam|kannu\s*koosudhu|irutu|iruttu|dim\s*pannu)\b/.test(text)) {
        setWakeLock(true);
        setVoiceBanner('✓ Dim Mode On', false);
    } else if (/\b(change\s*theme|next\s*theme|change\s*colou?r|switch\s*theme|colou?r\s*maathu|theme\s*maathu)\b/.test(text)) {
        cycleCarTheme();
    } else if (/\b(ocean|blue|cyan|neelam)\b/.test(text) && /\b(theme|colou?r)\b/.test(text)) {
        applyCarTheme('ocean', true);
    } else if (/\b(amber|gold|orange|yellow|manjal)\b/.test(text) && /\b(theme|colou?r)\b/.test(text)) {
        applyCarTheme('amber', true);
    } else if (/\b(emerald|green|pachai|passai)\b/.test(text) && /\b(theme|colou?r)\b/.test(text)) {
        applyCarTheme('emerald', true);
    } else if (/\b(ruby|red|crimson|sivappu|segappu)\b/.test(text) && /\b(theme|colou?r)\b/.test(text)) {
        applyCarTheme('ruby', true);
    } else if (/\b(next|skip|forward|change\s*the\s*song|change\s*song|another\s*song|dont\s*like\s*this|indha\s*paattu\s*vendam|intha\s*paattu\s*ventaam|vera\s*song|adutha|aduthu|atuththa|atuththu|vera\s*paattu|maathu|maathunga|maaththu)\b/.test(text)) {
        playNext();
        setVoiceBanner(`✓ Next song`, false);
    } else if (/\b(previous|prev|back|last\s*song|play\s*that\s*again|marubadiyum|marupatiyum|munthaya|mundhaya|munthaiya|munaadi|pinnadi|thirumba)\b/.test(text)) {
        playPrev();
        setVoiceBanner(`✓ Previous song`, false);
    } else if (/\b(pause|stop|niruthu|niruththu|niruthunga|niruththunga|pothum|podhum|stop\s*pannu)\b/.test(text)) {
        userPausedExplicitly = true;
        if (!audio.paused) audio.pause();
        setTimeout(() => { if (userPausedExplicitly && !audio.paused) audio.pause(); }, 400);
        setTimeout(() => { if (userPausedExplicitly && !audio.paused) audio.pause(); }, 900);
        setVoiceBanner(`✓ Paused`, false);
    } else if (/^(play|resume|start|aarambi|aarampi|thodangu|thotangu)(\s+(music|song|songs|audio|playback|my\s+music|paattu|paadal|paatal|pannu|pannunga))?$/.test(text) || /^(paattu|paadal|paatal|music)\s*(podu|potu|podunga|potunga|play\s*pannu|vaasi)$/.test(text)) {
        if (!currentSongId && allSongs.length > 0) {
            startDriveVibePlaylist(getTimeOfDayDriveVibe());
        } else if (audio.paused) {
            togglePlayPause();
        }
        setVoiceBanner(`✓ Playing`, false);
    } else if (/\b(morning|kaalai)\b/.test(text)) {
        startDriveVibePlaylist('Morning Drive');
        setVoiceBanner(`✓ Morning Drive`, false);
    } else if (/\b(afternoon|madhiyam|mathiyam)\b/.test(text)) {
        startDriveVibePlaylist('Afternoon Drive');
        setVoiceBanner(`✓ Afternoon Drive`, false);
    } else if (/\b(night|iravu)\b/.test(text)) {
        startDriveVibePlaylist('Night Drive');
        setVoiceBanner(`✓ Night Drive`, false);
    } else if (/\b(solo|thani|thaniya)\b/.test(text)) {
        startDriveVibePlaylist('Solo Drive');
        setVoiceBanner(`✓ Solo Drive`, false);
    } else if (/\b(retro|old|classic|pazhaya|pazhaiya|palaya|palaiya)\b/.test(text)) {
        startDriveVibePlaylist('Retro Classics');
        setVoiceBanner(`✓ Retro Classics`, false);
    } else if (/\b(mass|kuthu|kuththu|dance|aattam)\b/.test(text)) {
        startDriveVibePlaylist('Mass & Kuthu');
        setVoiceBanner(`✓ Mass & Kuthu`, false);
    } else if (/\b(chill|melody|melodies|melodi|amaithiyaana)\b/.test(text)) {
        startDriveVibePlaylist('Chill');
        setVoiceBanner(`✓ Chill Vibes`, false);
    } else if (/\b(like|love\s*this|semma\s*paattu|super\s*paattu|favorite|favourite|heart|pidichirukku|pitissirukku|pidicha)\b/.test(text)) {
        if (currentSongId) { toggleLike(currentSongId); updateCarModeUI(); }
        setVoiceBanner(`✓ Updated Favorites`, false);
    } else if (/\b(shuffle|kalakki)\b/.test(text)) {
        isShuffle = !isShuffle;
        updateControlStyles();
        updateCarModeUI();
        savePlaybackState();
        setVoiceBanner(`✓ Shuffle ${isShuffle ? 'On' : 'Off'}`, false);
    } else {
        // Smart Tamil/Tanglish/English phonetic + fuzzy voice search across song title, movie/album, artist, actor & composer
        const normalizePhonetic = (str) => {
            return (str || '')
                .toLowerCase()
                .replace(/\./g, '')
                .replace(/[^a-z0-9\s]/g, ' ')
                .replace(/zh/g, 'l')
                .replace(/sh/g, 's')
                .replace(/th/g, 't')
                .replace(/dh/g, 'd')
                .replace(/bh/g, 'b')
                .replace(/gh/g, 'g')
                .replace(/kh/g, 'k')
                .replace(/ph/g, 'f')
                .replace(/ee/g, 'i')
                .replace(/oo/g, 'u')
                .replace(/iy/g, 'y')
                .replace(/([a-z])\1+/g, '$1') // collapse double letters: aa->a, ll->l, etc.
                .replace(/\s+/g, ' ')
                .trim();
        };

        const FILLERS = new Set([
            'play', 'put', 'start', 'listen', 'open', 'turn', 'on', 'to', 'the', 'a', 'an',
            'of', 'from', 'by', 'via', 'in', 'for', 'with', 'song', 'songs', 'music',
            'track', 'tracks', 'album', 'movie', 'film', 'artist', 'singer', 'actor',
            'composer', 'director', 'hits', 'hit', 'best', 'top', 'please', 'me', 'some',
            'certain', 'specific', 'playlist', 'all',
            // Natural Tamil / Tanglish filler words (including direct tamilToLatin forms)
            'paattu', 'pattu', 'paatu', 'paadal', 'paatal', 'paadalgal', 'paatalkal', 'padal', 'padam', 'patam', 'cinema',
            'podu', 'potu', 'podunga', 'potunga', 'poda', 'pota', 'pannu', 'pannunga', 'keka', 'kelu', 'kekanum',
            'vaasi', 'oru', 'enna', 'nalla', 'super', 'konjam', 'inga', 'adhu'
        ]);

        const ALIASES = {
            'spb': 'balasubrahmanyam',
            'tms': 'soundararajan',
            'msv': 'viswanathan',
            'arr': 'rahman',
            'ar': 'rahman',
            'gv': 'prakash',
            'gvp': 'prakash',
            'u1': 'yuvan',
            'ysr': 'yuvan',
            'sk': 'sivakarthikeyan',
            'thalapathy': 'vijay',
            'thalapathi': 'vijay',
            'thala': 'ajith',
            'superstar': 'rajinikanth',
            'rajini': 'rajinikanth',
            'ilayaraja': 'ilaiyaraaja',
            'ilaiyaraja': 'ilaiyaraaja',
            'raja': 'ilaiyaraaja',
            'rahman': 'rahman',
            'raguman': 'rahman',
            'sivaji': 'sivaji',
            'shivaji': 'sivaji',
            'mgr': 'mgr',
            'emjiyar': 'mgr',
            'gemini': 'gemini',
            'jemini': 'gemini'
        };

        const rawTokens = text
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter(t => t.length > 0 && !FILLERS.has(t))
            .map(t => ALIASES[t] || t);

        const normQuery = normalizePhonetic(rawTokens.join(' '));
        const normTokens = rawTokens.map(normalizePhonetic).filter(Boolean);

        const editDist = (a, b) => {
            if (Math.abs(a.length - b.length) > 3) return 99;
            const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
            for (let j = 1; j <= b.length; j++) dp[0][j] = j;
            for (let i = 1; i <= a.length; i++) {
                for (let j = 1; j <= b.length; j++) {
                    dp[i][j] = a[i - 1] === b[j - 1]
                        ? dp[i - 1][j - 1]
                        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
                }
            }
            return dp[a.length][b.length];
        };

        const scored = [];
        if (normTokens.length > 0) {
            allSongs.forEach(s => {
                const nTitle = normalizePhonetic(s.title);
                const nMovie = normalizePhonetic(s.movie);
                const nArtist = normalizePhonetic(s.artist);
                const nActors = normalizePhonetic(s.actors || '');
                const nComp = normalizePhonetic(s.musicDirector || '');
                const fullHay = `${nTitle} ${nMovie} ${nArtist} ${nActors} ${nComp}`;
                const hayWords = fullHay.split(/\s+/).filter(Boolean);

                let score = 0;
                if (normQuery.length >= 3) {
                    if (nTitle.includes(normQuery)) score += 120;
                    if (nMovie.includes(normQuery)) score += 100;
                    if (nActors.includes(normQuery) || nArtist.includes(normQuery) || nComp.includes(normQuery)) score += 90;
                }

                let matchedTokens = 0;
                for (const tok of normTokens) {
                    if (fullHay.includes(tok)) {
                        matchedTokens++;
                        score += 40;
                    } else if (tok.length >= 4) {
                        const fuzzyHit = hayWords.some(w => {
                            if (w.length < 3) return false;
                            const d = editDist(tok, w);
                            return d <= (tok.length >= 7 ? 2 : 1);
                        });
                        if (fuzzyHit) {
                            matchedTokens++;
                            score += 25;
                        }
                    }
                }

                // Require all tokens to match if <= 2 tokens, or at least half if 3+ tokens
                const minNeeded = normTokens.length <= 2 ? normTokens.length : Math.ceil(normTokens.length * 0.6);
                if (matchedTokens >= minNeeded && score > 0) {
                    scored.push({ song: s, score });
                }
            });
        }

        scored.sort((a, b) => b.score - a.score);
        const matches = scored.map(x => x.song);

        if (matches.length > 0) {
            const displayQ = rawTokens.join(' ') || rawText;
            currentPlaylist = matches;
            activeDriveVibe = null;
            activeCarQueueTitle = `"${displayQ}" (${matches.length} ${matches.length === 1 ? 'song' : 'songs'})`;
            if (carVibeStrip) {
                carVibeStrip.querySelectorAll('.car-vibe-pill').forEach(p => p.classList.remove('active'));
            }
            if (carQueueBtn) carQueueBtn.classList.add('has-filter');
            renderVoiceResultsView(displayQ, matches);
            playSong(matches[0].id, true);
            setVoiceBanner(`✓ Playing "${displayQ}" (${matches.length} ${matches.length === 1 ? 'song' : 'songs'})`, false);
        } else {
            setVoiceBanner(`No match for "${rawText}"`, false);
        }
    }
}

window.__tune4meVoiceResult = handleVoiceCommand;

function startDrivingVoiceCommand() {
    window.__tune4meMediaAction('duck');
    setVoiceBanner('Listening... speak now', true);

    // 1. Native Android Speech Recognizer (best reliability in Tune4me APK)
    if (window.Tune4meNative && typeof window.Tune4meNative.startVoiceCommand === 'function') {
        try {
            window.Tune4meNative.startVoiceCommand();
            return;
        } catch (e) {}
    }

    // 2. Web Speech API fallback (for mobile Chrome / desktop browsers)
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
        window.__tune4meMediaAction('unduck');
        setVoiceBanner('Voice needs Android App or Chrome', false);
        return;
    }
    try {
        const rec = new SpeechRec();
        rec.lang = 'en-IN';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (e) => {
            const spoken = e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : '';
            handleVoiceCommand(spoken);
        };
        rec.onerror = () => handleVoiceCommand('');
        rec.start();
    } catch (e) {
        handleVoiceCommand('');
    }
}

if (carVoiceBtn) {
    carVoiceBtn.addEventListener('click', startDrivingVoiceCommand);
}

init();
