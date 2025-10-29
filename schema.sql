CREATE DATABASE IF NOT EXISTS reviewsdb CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE reviewsdb;

CREATE TABLE IF NOT EXISTS reviews (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  category ENUM('Travel','Food','Books','Other') NOT NULL,
  rating TINYINT NOT NULL,
  author VARCHAR(100) NOT NULL,
  avatar VARCHAR(512),
  image_url VARCHAR(512),
  excerpt TEXT,
  content MEDIUMTEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (rating BETWEEN 1 AND 5)
);
