<?php

declare(strict_types=1);

use App\Services\TemporaryMediaStorage;
use Dotenv\Dotenv;

$root = dirname(__DIR__);
require $root . '/vendor/autoload.php';
Dotenv::createImmutable($root)->safeLoad();
$config = require $root . '/config/app.php';
$storage = new TemporaryMediaStorage($config['share_media']['storage_path'], $config['share_media']['png_max_bytes'], $config['share_media']['video_max_bytes'], $config['share_media']['quota_bytes'], $config['share_media']['ttl_seconds']);
fwrite(STDOUT, 'Temporary share media removed: ' . $storage->cleanup() . PHP_EOL);
