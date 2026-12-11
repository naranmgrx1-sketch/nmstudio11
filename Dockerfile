FROM php:8.3-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && docker-php-ext-install pdo_mysql \
    && rm -rf /var/lib/apt/lists/*

COPY . /var/www/html/

RUN chown -R www-data:www-data /var/www/html/uploads \
    && a2enmod headers

EXPOSE 80
