FROM handsonsecurity/seed-elgg:original

# Retain the inherited input filter and output views. Only the existing lab
# connection settings and a separate Apache site configuration are installed.
COPY image_www/elgg/settings.php /var/www/elgg/elgg-config/settings.php
COPY experiments/combined_defense/apache.conf /etc/apache2/sites-available/phase8.conf
RUN a2dissite 000-default.conf && a2ensite phase8.conf && apache2ctl configtest

CMD ["apache2ctl", "-D", "FOREGROUND"]
