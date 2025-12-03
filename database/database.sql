-- ============================================
-- Base de données CinéExplorer
-- ============================================
-- Ce script crée la base de données et la table
-- pour stocker les films favoris des utilisateurs
-- ============================================

-- Création de la base de données si elle n'existe pas
-- Utilise utf8mb4 pour supporter tous les caractères Unicode (émojis, accents, etc.)
CREATE DATABASE IF NOT EXISTS cinexplorer CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Sélection de la base de données pour les opérations suivantes
USE cinexplorer;

-- Table des favoris : stocke les films ajoutés aux favoris par les utilisateurs
CREATE TABLE IF NOT EXISTS favorites (
    -- Identifiant unique auto-incrémenté pour chaque enregistrement
    id INT AUTO_INCREMENT PRIMARY KEY,
    
    -- ID du film provenant de l'API TheMovieDB (identifiant unique du film)
    movie_id INT NOT NULL,
    
    -- Titre du film (obligatoire)
    title VARCHAR(255) NOT NULL,
    
    -- Chemin vers l'affiche du film (peut être NULL si pas d'affiche)
    poster_path VARCHAR(500),
    
    -- Synopsis/description du film (texte long)
    overview TEXT,
    
    -- Note moyenne du film sur 10 (ex: 8.5)
    vote_average DECIMAL(3,1),
    
    -- Date de sortie du film
    release_date DATE,
    
    -- Date et heure de création de l'enregistrement (ajouté automatiquement)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Contrainte d'unicité : un même film ne peut être ajouté qu'une seule fois
    UNIQUE KEY unique_movie (movie_id),
    
    -- Index sur movie_id pour améliorer les performances des requêtes de recherche
    INDEX idx_movie_id (movie_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;