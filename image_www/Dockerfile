FROM handsonsecurity/seed-elgg:original

# The original Elgg is installed inside /var/www/elgg
ARG WWWDir=/var/www/elgg

# The inherited Elgg application remains in the base image. These existing
# lab patches intentionally expose input/output behavior for local study.
COPY elgg/settings.php $WWWDir/elgg-config/
COPY elgg/dropdown.php elgg/text.php elgg/url.php  $WWWDir/vendor/elgg/elgg/views/default/output/
COPY elgg/input.php    $WWWDir/vendor/elgg/elgg/engine/lib/

# Keep the course premise: Brief Description accepts at most 250 characters.
# This only adds maxlength to the edit form; Elgg's action is unchanged.
# In this image the active plugin lives in the root mod/ directory.
COPY elgg/profile_edit.php $WWWDir/mod/profile/views/default/forms/profile/edit.php

# The browser-facing host and port are configured by Apache and ELGG_URL.
COPY apache_elgg.conf /etc/apache2/sites-available/
RUN a2dissite 000-default.conf && a2ensite apache_elgg.conf


# Serve harmless CSP comparison pages on distinct local hostnames.
COPY csp /var/www/csp
COPY apache_csp.conf   /etc/apache2/sites-available
RUN a2ensite apache_csp.conf && apache2ctl configtest

# The base image starts Apache through `service`, which clears container
# environment variables before PHP and PassEnv can read them.
CMD ["apache2ctl", "-D", "FOREGROUND"]

