<?php // teste local: php -S localhost:8000 router.php
$p = rtrim(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');
if ($p === '') { header('Location: /leitura-biblica', true, 302); return true; }
if ($p === '/leitura-biblica') { header('Content-Type: text/html; charset=utf-8'); readfile(__DIR__.'/leitura-biblica.html'); return true; }
if ($p === '/leitura-biblica/como-instalar') { header('Content-Type: text/html; charset=utf-8'); readfile(__DIR__.'/como-instalar.html'); return true; }
return false;
