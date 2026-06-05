// =========================================================================
// Movie & TV Show Explorer PRO - Advanced Logic
// =========================================================================

const API_KEY = 'b76703efa77d81e957c3c6f92d873c49'; 
const BASE_URL = 'https://api.themoviedb.org/3';
const IMG_URL = 'https://image.tmdb.org/t/p/w500';
const BG_URL = 'https://image.tmdb.org/t/p/original';

// DOM Elements
const moviesGrid = document.getElementById('moviesGrid');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const searchDropdown = document.getElementById('searchDropdown');
const sectionTitle = document.getElementById('sectionTitle');
const loadMoreBtn = document.getElementById('loadMoreBtn');
const themeToggle = document.getElementById('themeToggle');

// Modal Elements
const modal = document.getElementById('movieModal');
const modalBody = document.getElementById('modalBody');
const closeBtn = document.querySelector('.close-btn');
const castList = document.getElementById('castList');
const similarList = document.getElementById('similarList');

// Global State
let currentEndpoint = '/trending/movie/week';
let currentPage = 1;
let isSearchMode = false;
let currentSearchTerm = '';
let watchlist = JSON.parse(localStorage.getItem('watchlist')) || [];
let historyList = JSON.parse(localStorage.getItem('history')) || [];

// =========================================================================
// Theme Switcher Logic
// =========================================================================
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'light') {
    document.body.classList.add('light-mode');
}
themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('light-mode');
    if (document.body.classList.contains('light-mode')) {
        localStorage.setItem('theme', 'light');
    } else {
        localStorage.setItem('theme', 'dark');
    }
});

// =========================================================================
// Fetch Movies Logic
// =========================================================================
async function getMovies(url, append = false, isSearchDropdown = false) {
    if(!isSearchDropdown && !append) showSkeletons(); 
    
    try {
        const response = await fetch(url);
        const data = await response.json();
        
        if(isSearchDropdown) {
            // Live Search Dropdown: No delay
            if (data.results && data.results.length > 0) {
                showDropdown(data.results);
            } else {
                searchDropdown.classList.remove('active');
            }
        } else {
            // Grid Results
            setTimeout(() => {
                if (data.results && data.results.length > 0) {
                    showMovies(data.results, append);
                    // Show Load More button if there are pages left (except for watchlist)
                    if(data.page < data.total_pages && currentEndpoint !== 'watchlist') {
                        loadMoreBtn.style.display = 'inline-block';
                    } else {
                        loadMoreBtn.style.display = 'none';
                    }
                } else {
                    if(!append) moviesGrid.innerHTML = '<h2 style="color:var(--text-primary); width:100%; text-align:center;">No movies found.</h2>';
                    loadMoreBtn.style.display = 'none';
                }
            }, append ? 0 : 800); // Only delay on initial load, not append
        }
    } catch (error) {
        console.error("Error fetching data: ", error);
        if(!isSearchDropdown && !append) {
            moviesGrid.innerHTML = '<h2 style="color:red; width:100%; text-align:center;">Error loading data. Check internet connection.</h2>';
        }
    }
}

// Show Skeleton Cards
function showSkeletons() {
    moviesGrid.innerHTML = '';
    loadMoreBtn.style.display = 'none';
    for(let i=0; i<10; i++){
        moviesGrid.innerHTML += `<div class="skeleton-card"></div>`;
    }
}

// Display Movies in Grid
function showMovies(data, append = false) {
    if(!append) {
        moviesGrid.innerHTML = '';
        // Setup Hero Carousel only on initial load
        if (data.length > 0 && currentEndpoint !== 'watchlist') {
            setupHeroCarousel(data.slice(0, 5));
        }
    }

    data.forEach(movie => {
        const { id, title, name, poster_path, vote_average, overview, backdrop_path } = movie;
        const displayTitle = title || name; 
        
        const movieCard = document.createElement('div');
        movieCard.classList.add('movie-card');
        if(!append) {
            const animations = ['fade-up', 'zoom-in-up', 'flip-left'];
            movieCard.setAttribute('data-aos', animations[Math.floor(Math.random() * animations.length)]);
            movieCard.setAttribute('data-aos-duration', '800');
        }

        const imagePath = poster_path ? IMG_URL + poster_path : 'https://via.placeholder.com/500x750?text=No+Image';
        
        // Check if in watchlist
        const isSaved = watchlist.some(m => m.id === id);
        const heartClass = isSaved ? 'heart-icon saved' : 'heart-icon';

        movieCard.innerHTML = `
            <div class="${heartClass}" data-id="${id}">❤️</div>
            <img src="${imagePath}" alt="${displayTitle}">
            <div class="movie-info">
                <h3 class="movie-title">${displayTitle}</h3>
                <span class="movie-rating">⭐ ${vote_average ? vote_average.toFixed(1) : 'N/A'}</span>
            </div>
        `;

        // Click on Heart
        const heartBtn = movieCard.querySelector('.heart-icon');
        heartBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent opening modal
            toggleWatchlist(movie, heartBtn);
        });

        // Add Click Event to open Modal
        movieCard.addEventListener('click', () => {
            openExpandedModal(movie);
        });

        moviesGrid.appendChild(movieCard);
    });

    // Refresh AOS animations to account for the new document height
    if(typeof AOS !== 'undefined') {
        AOS.refresh();
    }
}

// =========================================================================
// Watchlist Logic
// =========================================================================
function toggleWatchlist(movie, heartElement) {
    const isSavedIndex = watchlist.findIndex(m => m.id === movie.id);
    if (isSavedIndex > -1) {
        // Remove from watchlist
        watchlist.splice(isSavedIndex, 1);
        heartElement.classList.remove('saved');
    } else {
        // Add to watchlist
        watchlist.push(movie);
        heartElement.classList.add('saved');
    }
    localStorage.setItem('watchlist', JSON.stringify(watchlist));
    
    // If we are currently viewing the watchlist tab, refresh the grid
    if(currentEndpoint === 'watchlist') {
        showMovies(watchlist, false);
        if(watchlist.length === 0) {
            moviesGrid.innerHTML = '<h2 style="color:var(--text-primary); width:100%; text-align:center;">Your watchlist is empty.</h2>';
        }
    }
}

// =========================================================================
// Hero Banner Carousel Logic
// =========================================================================
let heroMovies = [];
let currentHeroIndex = 0;
let heroInterval;

function setupHeroCarousel(movies) {
    heroMovies = movies;
    currentHeroIndex = 0;
    clearInterval(heroInterval); 
    
    renderHeroIndicators();
    changeHeroSlide(currentHeroIndex);
    
    // Auto-slide every 5 seconds
    heroInterval = setInterval(() => {
        currentHeroIndex = (currentHeroIndex + 1) % heroMovies.length;
        changeHeroSlide(currentHeroIndex);
    }, 5000);
}

function renderHeroIndicators() {
    const indicators = document.getElementById('heroIndicators');
    indicators.innerHTML = '';
    
    heroMovies.forEach((_, index) => {
        const dot = document.createElement('div');
        dot.classList.add('indicator-dot');
        if(index === 0) dot.classList.add('active');
        
        dot.addEventListener('click', () => {
            currentHeroIndex = index;
            changeHeroSlide(currentHeroIndex);
            
            clearInterval(heroInterval);
            heroInterval = setInterval(() => {
                currentHeroIndex = (currentHeroIndex + 1) % heroMovies.length;
                changeHeroSlide(currentHeroIndex);
            }, 5000);
        });
        
        indicators.appendChild(dot);
    });
}

function changeHeroSlide(index) {
    const movie = heroMovies[index];
    const heroTitle = document.getElementById('heroTitle');
    const heroDescription = document.getElementById('heroDescription');
    const heroBanner = document.getElementById('heroBanner');
    const contentBox = document.querySelector('.hero-content');
    
    // Update active dot
    document.querySelectorAll('.indicator-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
    });

    contentBox.classList.add('fade-out');
    
    setTimeout(() => {
        const displayTitle = movie.title || movie.name;
        heroTitle.innerText = displayTitle;
        heroDescription.innerText = movie.overview ? (movie.overview.substring(0, 150) + "...") : "No description available.";
        
        if(movie.backdrop_path) {
            heroBanner.style.backgroundImage = `url('${BG_URL}${movie.backdrop_path}')`;
        }
        
        const trailerBtn = document.getElementById('trailerBtn');
        if(trailerBtn) {
            trailerBtn.onclick = () => window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(displayTitle + ' official trailer')}`, '_blank');
        }
        
        contentBox.classList.remove('fade-out');
    }, 500);
}

// =========================================================================
// Expanded Modal Logic (Cast & Similar)
// =========================================================================
async function openExpandedModal(movie) {
    // Add to history
    if(!historyList.some(m => m.id === movie.id)) {
        historyList.unshift(movie);
        if(historyList.length > 15) historyList.pop();
        localStorage.setItem('history', JSON.stringify(historyList));
    }
    
    // Reset Views
    document.getElementById('mainModalView').style.display = 'block';
    document.getElementById('actorModalView').style.display = 'none';

    const { id, title, name, vote_average, overview, poster_path } = movie;
    const displayTitle = title || name;
    const imagePath = poster_path ? IMG_URL + poster_path : 'https://via.placeholder.com/500x750?text=No+Image';
    
    modalBody.innerHTML = `
        <img class="modal-img" src="${imagePath}" alt="${displayTitle}">
        <div class="modal-info">
            <h2 class="modal-title">${displayTitle}</h2>
            <div class="modal-rating">⭐ ${vote_average ? vote_average.toFixed(1) : 'N/A'}</div>
            <p class="modal-overview">${overview || 'No overview available for this title.'}</p>
            <div class="hero-buttons">
                <button class="btn-primary" onclick="window.open('https://www.youtube.com/results?search_query=${encodeURIComponent(displayTitle + ' official trailer')}', '_blank')">Watch Trailer</button>
            </div>
        </div>
    `;
    
    // Clear old cast/similar
    castList.innerHTML = '<p style="color:var(--text-primary);">Loading cast...</p>';
    similarList.innerHTML = '<p style="color:var(--text-primary);">Loading similar movies...</p>';
    
    modal.classList.add('show');
    document.body.style.overflow = 'hidden'; 

    // Fetch Cast & Similar in parallel
    try {
        const [castRes, similarRes] = await Promise.all([
            fetch(`${BASE_URL}/movie/${id}/credits?api_key=${API_KEY}`),
            fetch(`${BASE_URL}/movie/${id}/similar?api_key=${API_KEY}`)
        ]);
        
        const castData = await castRes.json();
        const similarData = await similarRes.json();
        
        // Render Cast
        if(castData.cast && castData.cast.length > 0) {
            castList.innerHTML = '';
            const topCast = castData.cast.slice(0, 10);
            topCast.forEach(actor => {
                const actorImg = actor.profile_path ? IMG_URL + actor.profile_path : 'https://via.placeholder.com/100?text=No+Pic';
                const castCard = document.createElement('div');
                castCard.classList.add('cast-item');
                castCard.innerHTML = `
                    <img src="${actorImg}" alt="${actor.name}">
                    <p>${actor.name}</p>
                `;
                // Add click event for Actor Profile
                castCard.addEventListener('click', () => openActorModal(actor.id));
                castList.appendChild(castCard);
            });
        } else {
            castList.innerHTML = '<p style="color:var(--text-primary);">No cast information available.</p>';
        }
        
        // Render Similar
        if(similarData.results && similarData.results.length > 0) {
            similarList.innerHTML = '';
            const topSimilar = similarData.results.slice(0, 10);
            topSimilar.forEach(sim => {
                const simTitle = sim.title || sim.name;
                const simImg = sim.poster_path ? IMG_URL + sim.poster_path : 'https://via.placeholder.com/150x220?text=No+Image';
                const simCard = document.createElement('div');
                simCard.classList.add('similar-card');
                simCard.innerHTML = `<img src="${simImg}" alt="${simTitle}" title="${simTitle}">`;
                
                // Click similar to open its modal
                simCard.addEventListener('click', () => {
                    openExpandedModal(sim); 
                });
                
                similarList.appendChild(simCard);
            });
        } else {
            similarList.innerHTML = '<p style="color:var(--text-primary);">No similar movies found.</p>';
        }
        
    } catch (e) {
        console.error("Error fetching extras", e);
        castList.innerHTML = '<p style="color:red;">Failed to load.</p>';
        similarList.innerHTML = '<p style="color:red;">Failed to load.</p>';
    }
}

async function openActorModal(actorId) {
    document.getElementById('mainModalView').style.display = 'none';
    document.getElementById('actorModalView').style.display = 'block';
    
    const actorHeader = document.getElementById('actorHeader');
    const actorMoviesList = document.getElementById('actorMoviesList');
    
    actorHeader.innerHTML = '<p style="color:white;">Loading actor details...</p>';
    actorMoviesList.innerHTML = '';
    
    try {
        const [personRes, creditsRes] = await Promise.all([
            fetch(`${BASE_URL}/person/${actorId}?api_key=${API_KEY}`),
            fetch(`${BASE_URL}/person/${actorId}/movie_credits?api_key=${API_KEY}`)
        ]);
        
        const person = await personRes.json();
        const credits = await creditsRes.json();
        
        const imgPath = person.profile_path ? IMG_URL + person.profile_path : 'https://via.placeholder.com/150';
        
        actorHeader.innerHTML = `
            <img class="actor-img" src="${imgPath}" alt="${person.name}">
            <div class="actor-info">
                <h2 class="actor-name">${person.name}</h2>
                <p style="color:var(--accent-color); margin-bottom:10px;">
                    ${person.birthday ? 'Born: ' + person.birthday : ''} 
                    ${person.place_of_birth ? 'in ' + person.place_of_birth : ''}
                </p>
                <p class="actor-bio">${person.biography || 'No biography available for this actor.'}</p>
            </div>
        `;
        
        if(credits.cast && credits.cast.length > 0) {
            // Sort by popularity and get top 10
            const topMovies = credits.cast.sort((a,b) => b.popularity - a.popularity).slice(0, 10);
            topMovies.forEach(sim => {
                const simTitle = sim.title || sim.name;
                const simImg = sim.poster_path ? IMG_URL + sim.poster_path : 'https://via.placeholder.com/150x220?text=No+Image';
                const simCard = document.createElement('div');
                simCard.classList.add('similar-card');
                simCard.innerHTML = `<img src="${simImg}" alt="${simTitle}" title="${simTitle}">`;
                simCard.addEventListener('click', () => {
                    document.getElementById('mainModalView').style.display = 'block';
                    document.getElementById('actorModalView').style.display = 'none';
                    openExpandedModal(sim);
                });
                actorMoviesList.appendChild(simCard);
            });
        } else {
            actorMoviesList.innerHTML = '<p style="color:white;">No known movies.</p>';
        }
    } catch(e) {
        actorHeader.innerHTML = '<p style="color:red;">Error loading actor details.</p>';
    }
}

// Actor Back Button
document.getElementById('backToMovieBtn').addEventListener('click', () => {
    document.getElementById('mainModalView').style.display = 'block';
    document.getElementById('actorModalView').style.display = 'none';
});

closeBtn.addEventListener('click', () => {
    modal.classList.remove('show');
    document.body.style.overflow = 'auto'; 
    document.getElementById('mainModalView').style.display = 'block';
    document.getElementById('actorModalView').style.display = 'none';
});

window.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.classList.remove('show');
        document.body.style.overflow = 'auto';
        document.getElementById('mainModalView').style.display = 'block';
        document.getElementById('actorModalView').style.display = 'none';
    }
});

// =========================================================================
// Category / Tabs / Pagination Logic
// =========================================================================
const categoryBtns = document.querySelectorAll('.category-btn');

categoryBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        categoryBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        sectionTitle.innerText = btn.innerText;
        isSearchMode = false;
        currentPage = 1;
        
        if (btn.id === 'watchlistTab') {
            currentEndpoint = 'watchlist';
            loadMoreBtn.style.display = 'none';
            if(watchlist.length > 0) {
                showMovies(watchlist, false);
            } else {
                moviesGrid.innerHTML = '<h2 style="color:var(--text-primary); width:100%; text-align:center;">Your watchlist is empty.</h2>';
            }
        } else if (btn.id === 'historyTab') {
            currentEndpoint = 'history';
            loadMoreBtn.style.display = 'none';
            if(historyList.length > 0) {
                showMovies(historyList, false);
            } else {
                moviesGrid.innerHTML = '<h2 style="color:var(--text-primary); width:100%; text-align:center;">Your history is empty.</h2>';
            }
        } else {
            currentEndpoint = btn.getAttribute('data-url');
            const joiner = currentEndpoint.includes('?') ? '&' : '?';
            getMovies(`${BASE_URL}${currentEndpoint}${joiner}api_key=${API_KEY}&page=${currentPage}`);
        }
    });
});

// Load More Button
loadMoreBtn.addEventListener('click', () => {
    currentPage++;
    if(isSearchMode) {
        getMovies(`${BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(currentSearchTerm)}&page=${currentPage}`, true, false);
    } else {
        const joiner = currentEndpoint.includes('?') ? '&' : '?';
        getMovies(`${BASE_URL}${currentEndpoint}${joiner}api_key=${API_KEY}&page=${currentPage}`, true, false);
    }
});

// =========================================================================
// Live Search Logic (Debounced)
// =========================================================================
let searchTimeout;

searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const searchTerm = e.target.value.trim();
    
    if (searchTerm.length > 0) {
        searchTimeout = setTimeout(() => {
            getMovies(`${BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(searchTerm)}`, false, true);
        }, 200);
    } else {
        searchDropdown.classList.remove('active');
    }
});

function showDropdown(data) {
    searchDropdown.innerHTML = '';
    const results = data.slice(0, 5);
    
    results.forEach(movie => {
        const { title, name, poster_path, release_date, first_air_date } = movie;
        const displayTitle = title || name;
        const year = (release_date || first_air_date || '').split('-')[0];
        const imagePath = poster_path ? IMG_URL + poster_path : 'https://via.placeholder.com/40x60?text=N/A';
        
        const li = document.createElement('li');
        li.classList.add('dropdown-item');
        li.innerHTML = `
            <img src="${imagePath}" alt="${displayTitle}">
            <div class="dropdown-info">
                <h4>${displayTitle}</h4>
                <span>${year}</span>
            </div>
        `;
        
        li.addEventListener('click', () => {
            openExpandedModal(movie);
            searchDropdown.classList.remove('active');
            searchInput.value = '';
        });
        
        searchDropdown.appendChild(li);
    });
    
    searchDropdown.classList.add('active');
}

document.addEventListener('click', (e) => {
    if(!e.target.closest('.search-wrapper')) {
        searchDropdown.classList.remove('active');
    }
});

searchBtn.addEventListener('click', () => {
    const searchTerm = searchInput.value;
    if (searchTerm) {
        isSearchMode = true;
        currentSearchTerm = searchTerm;
        currentPage = 1;
        sectionTitle.innerText = `Search Results for "${searchTerm}"`;
        // Fetch as grid results (append = false, isSearchDropdown = false)
        getMovies(`${BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(searchTerm)}&page=${currentPage}`, false, false);
        searchDropdown.classList.remove('active');
    }
});

searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') searchBtn.click();
});

// =========================================================================
// Voice Search API Logic
// =========================================================================
const voiceBtn = document.getElementById('voiceBtn');
if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    voiceBtn.addEventListener('click', () => {
        voiceBtn.classList.add('listening');
        searchInput.placeholder = "Listening... Speak now 🎤";
        recognition.start();
    });
    
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        searchInput.value = transcript;
        voiceBtn.classList.remove('listening');
        searchInput.placeholder = "Search for a movie...";
        searchBtn.click(); // Auto-search
    };
    
    recognition.onerror = () => {
        voiceBtn.classList.remove('listening');
        searchInput.placeholder = "Search for a movie...";
        alert("Voice recognition failed. Please try again.");
    };
    
    recognition.onend = () => {
        voiceBtn.classList.remove('listening');
        searchInput.placeholder = "Search for a movie...";
    };
} else {
    voiceBtn.style.display = 'none';
}

// =========================================================================
// Initialization
// =========================================================================
getMovies(`${BASE_URL}/trending/movie/week?api_key=${API_KEY}`);
