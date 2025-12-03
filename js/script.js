// Config API
const API_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJmODk0NGI2MGI5NGNmZjI4MTA5ZmY4YTNlYTU4YjFiZiIsIm5iZiI6MTc2NDA4MDYyNi43NTEwMDAyLCJzdWIiOiI2OTI1YmJmMmVkZjBjNGI2ZDZjMTFhYzIiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.cRMv6TYEkFxzh_vdKLgNcohXL2hLBI5ga1cOEMdmZfc';
const API_BASE = 'https://api.themoviedb.org/3';
const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

// State global (ouais je sais, pas optimal mais ça marche)
let state = {
    category: 'all',
    movies: [],
    favs: [],
    page: 1,
    maxPages: 1,
    loading: false
};

// Cache des éléments DOM pour pas les chercher 50 fois
const $ = { 
    search: document.getElementById('search-input'),
    container: document.getElementById('movies-container'),
    loader: document.getElementById('loader'),
    categories: document.querySelectorAll('.category-btn'),
    modal: document.getElementById('movie-modal'),
    modalBody: document.getElementById('modal-body'),
    favsPage: document.getElementById('favorites-page'),
    favsContainer: document.getElementById('favorites-container')
};

// Init au chargement
(function() {
    // Charge les favoris depuis localStorage
    try {
        if (typeof localStorage !== 'undefined') {
            state.favs = JSON.parse(localStorage.getItem('favs') || '[]');
        }
    } catch (e) {
        state.favs = [];
    }
    
    // Check dark mode
    if (typeof localStorage !== 'undefined' && localStorage.getItem('dark') === 'true') {
        document.body.classList.add('dark-mode');
        document.getElementById('theme-toggle').querySelector('i').className = 'fas fa-sun';
    }
    
    // Event listeners
    $.search.addEventListener('input', debounce(search, 500));
    
    $.categories.forEach(btn => {
        btn.onclick = () => {
            $.categories.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.category = btn.dataset.category;
            resetAndLoad();
        };
    });
    
    document.getElementById('random-btn').onclick = randomMovie;
    document.getElementById('favorites-btn').onclick = showFavs;
    document.getElementById('theme-toggle').onclick = toggleDark;
    document.getElementById('modal-close').onclick = closeModal;
    
    // Click en dehors de la modal = fermeture
    $.modal.onclick = e => e.target === $.modal && closeModal();
    
    // Infinite scroll (un peu bricolé mais ça fonctionne)
    window.onscroll = () => {
        if (state.loading || !$.favsPage.classList.contains('hidden')) return;
        
        const bottom = window.innerHeight + window.scrollY >= document.body.offsetHeight - 600;
        if (bottom && state.page < state.maxPages) loadMore();
    };
    
    // On charge les films au démarrage
    loadMovies();
})();

// Fetch wrapper avec gestion d'erreur minimale
async function api(endpoint) {
    try {
        const res = await fetch(API_BASE + endpoint, {
            headers: { 'Authorization': `Bearer ${API_TOKEN}` }
        });
        return await res.json();
    } catch (err) {
        console.log('Erreur API:', err);
        return null;
    }
}

// Reset state et recharge
function resetAndLoad() {
    state.page = 1;
    state.movies = [];
    loadMovies();
}

// Charge les films (5 pages d'un coup pour avoir du contenu)
async function loadMovies() {
    showLoader();
    
    // On charge 5 pages en parallèle parce que pourquoi pas
    const pages = [1,2,3,4,5];
    const endpoint = state.category === 'all' 
        ? '/discover/movie?page={p}&sort_by=popularity.desc'
        : `/discover/movie?with_genres=${state.category}&sort_by=popularity.desc&page={p}`;
    
    const results = await Promise.all(
        pages.map(p => api(endpoint.replace('{p}', p)))
    );
    
    state.movies = results.flatMap(r => r?.results || []);
    state.maxPages = Math.min(results[0]?.total_pages || 500, 500);
    state.page = 5;
    
    render(state.movies);
    hideLoader();
}

// Charge plus de films (scroll infini)
async function loadMore() {
    if (state.loading) return;
    state.loading = true;
    state.page++;
    
    const endpoint = state.category === 'all'
        ? `/discover/movie?page=${state.page}&sort_by=popularity.desc`
        : `/discover/movie?with_genres=${state.category}&sort_by=popularity.desc&page=${state.page}`;
    
    const data = await api(endpoint);
    if (data?.results) {
        state.movies.push(...data.results);
        appendMovies(data.results);
    }
    
    state.loading = false;
}

// Recherche
async function search() {
    const q = $.search.value.trim();
    
    if (q.length < 2) {
        resetAndLoad();
        return;
    }
    
    showLoader();
    state.page = 1;
    state.movies = [];
    
    // Charge uniquement la première page de résultats pour afficher seulement les films recherchés
    const data = await api(`/search/movie?query=${encodeURIComponent(q)}&page=1`);
    
    if (data?.results) {
        // Filtre les résultats pour ne garder que ceux qui correspondent vraiment à la recherche
        const searchLower = q.toLowerCase();
        state.movies = data.results.filter(movie => 
            movie.title.toLowerCase().includes(searchLower) ||
            (movie.original_title && movie.original_title.toLowerCase().includes(searchLower))
        );
        state.maxPages = Math.min(data.total_pages || 1, 500);
    } else {
        state.movies = [];
        state.maxPages = 1;
    }
    
    state.page = 1;
    render(state.movies);
    hideLoader();
}

// Affiche les films
function render(movies) {
    $.container.innerHTML = '';
    $.favsPage.classList.add('hidden');
    
    if (!movies.length) {
        $.container.innerHTML = '<div class="empty-state"><i class="fas fa-film"></i><p>Aucun film trouvé</p></div>';
        return;
    }
    
    movies.forEach(m => $.container.appendChild(createCard(m)));
    
    // Animation GSAP - attendre que le DOM soit prêt
    requestAnimationFrame(() => {
        const cards = $.container.querySelectorAll('.movie-card');
        if (cards.length > 0) {
            gsap.fromTo(cards, 
                { opacity: 0, y: 30 },
                { opacity: 1, y: 0, duration: 0.5, stagger: 0.02, clearProps: 'y' }
            );
        }
    });
}

// Ajoute des films (scroll infini)
function appendMovies(movies) {
    const frag = document.createDocumentFragment();
    const newCards = [];
    movies.forEach(m => {
        const card = createCard(m);
        newCards.push(card);
        frag.appendChild(card);
    });
    $.container.appendChild(frag);
    
    // Animation GSAP uniquement sur les nouveaux éléments
    requestAnimationFrame(() => {
        if (newCards.length > 0) {
            gsap.fromTo(newCards, 
                { opacity: 0, y: 30 },
                { 
                    opacity: 1, y: 0, duration: 0.5, stagger: 0.02, clearProps: 'y'
                }
            );
        }
    });
}

// Crée une carte film
function createCard(movie) {
    const card = document.createElement('div');
    card.className = 'movie-card';
    
    const poster = movie.poster_path 
        ? IMG_BASE + movie.poster_path
        : './assets/images/NotFound.jpg';
    
    card.innerHTML = `
        <img src="${poster}" alt="${movie.title}" loading="lazy">
        <div class="movie-card-overlay">
            <div class="movie-card-title">${movie.title}</div>
            <div class="movie-card-rating">
                <i class="fas fa-star"></i> ${movie.vote_average.toFixed(1)}
            </div>
        </div>
    `;
    
    card.onclick = () => showDetails(movie.id);
    return card;
}

// Affiche les détails d'un film
async function showDetails(id) {
    showLoader();
    
    // Charge film + casting en parallèle
    const [movie, credits] = await Promise.all([
        api(`/movie/${id}`),
        api(`/movie/${id}/credits`)
    ]);
    
    if (!movie) {
        hideLoader();
        return;
    }
    
    // Ajoute le film au state si pas déjà là
    if (!state.movies.find(m => m.id === id)) {
        state.movies.push(movie);
    }
    
    const isFav = state.favs.some(f => f.id === id);
    const poster = movie.poster_path ? IMG_BASE + movie.poster_path : './assets/images/NotFound.png';
    const genres = movie.genres.map(g => `<span class="genre-tag">${g.name}</span>`).join('');
    
    // Casting (max 10)
    let castHTML = '';
    if (credits?.cast) {
        castHTML = credits.cast.slice(0, 10).map(actor => {
            const photo = actor.profile_path ? IMG_BASE + actor.profile_path : './assets/images/NotFound.png';
            return `
                <div class="cast-item">
                    <img src="${photo}" alt="${actor.name}">
                    <div class="cast-item-name">${actor.name}</div>
                </div>
            `;
        }).join('');
    }
    
    $.modalBody.innerHTML = `
        <div class="movie-details">
            <div class="movie-details-poster">
                <img src="${poster}" alt="${movie.title}">
            </div>
            <div class="movie-details-info">
                <h1>${movie.title}</h1>
                <div class="movie-details-meta">
                    <span class="movie-details-rating">
                        <i class="fas fa-star"></i> ${movie.vote_average.toFixed(1)}/10
                    </span>
                    <span><i class="fas fa-clock"></i> ${movie.runtime || 'N/A'} min</span>
                    <span><i class="fas fa-calendar"></i> ${movie.release_date ? new Date(movie.release_date).toLocaleDateString('fr-FR') : 'N/A'}</span>
                </div>
                <div class="movie-details-genres">${genres}</div>
                <p class="movie-details-overview">${movie.overview || 'Aucun synopsis disponible.'}</p>
                <button class="favorite-btn ${isFav ? 'active' : ''}" onclick="toggleFav(${id})">
                    <i class="fas fa-heart"></i>
                    ${isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                </button>
                ${castHTML ? `
                    <div class="movie-details-cast">
                        <h3>Acteurs principaux</h3>
                        <div class="cast-list">${castHTML}</div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
    
    $.modal.classList.remove('hidden');
    hideLoader();
    
    // Animation GSAP de la modal - attendre que le DOM soit prêt
    const modalContent = document.querySelector('.modal-content');
    if (modalContent) {
        gsap.killTweensOf(modalContent);
        requestAnimationFrame(() => {
            gsap.fromTo(modalContent,
                { opacity: 0, scale: 0.9, y: 50 },
                { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: 'power3.out', clearProps: 'y' }
            );
        });
    }
}

function closeModal() {
    const modalContent = document.querySelector('.modal-content');
    if (modalContent) {
        gsap.killTweensOf(modalContent);
        gsap.to(modalContent, {
            opacity: 0, scale: 0.9, y: 50, duration: 0.3, clearProps: 'y',
            onComplete: () => $.modal.classList.add('hidden')
        });
    } else {
        $.modal.classList.add('hidden');
    }
}

// Film random
async function randomMovie() {
    showLoader();
    const randomPage = Math.floor(Math.random() * 100) + 1;
    const data = await api(`/discover/movie?page=${randomPage}&sort_by=popularity.desc`);
    
    if (data?.results?.length) {
        const movie = data.results[Math.floor(Math.random() * data.results.length)];
        await showDetails(movie.id);
    }
    hideLoader();
}

// Toggle favori
function toggleFav(id) {
    const movie = state.movies.find(m => m.id === id);
    if (!movie) return;
    
    const idx = state.favs.findIndex(f => f.id === id);
    
    if (idx > -1) {
        state.favs.splice(idx, 1);
    } else {
        state.favs.push(movie);
    }
    
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('favs', JSON.stringify(state.favs));
    }
    showDetails(id); // Refresh modal
    if (!$.favsPage.classList.contains('hidden')) showFavs(); // Refresh page favs si affichée
}

// Page favoris
function showFavs() {
    $.container.innerHTML = '';
    $.favsPage.classList.remove('hidden');
    $.favsContainer.innerHTML = '';
    
    if (!state.favs.length) {
        $.favsContainer.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <i class="fas fa-heart"></i>
                <p>Aucun favori pour le moment</p>
            </div>
        `;
        return;
    }
    
    state.favs.forEach(m => $.favsContainer.appendChild(createCard(m)));
    
    // Animation GSAP des favoris - attendre que le DOM soit prêt
    requestAnimationFrame(() => {
        const favCards = $.favsContainer.querySelectorAll('.movie-card');
        if (favCards.length > 0) {
            gsap.fromTo(favCards,
                { opacity: 0, y: 30 },
                { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, clearProps: 'y' }
            );
        }
    });
}

// Dark mode
function toggleDark() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('dark', isDark);
    }
    
    const icon = document.getElementById('theme-toggle').querySelector('i');
    icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
}

// Utils
function showLoader() { $.loader.classList.remove('hidden'); }
function hideLoader() { $.loader.classList.add('hidden'); }

function debounce(fn, delay) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

// Expose pour onclick dans le HTML
window.toggleFav = toggleFav;