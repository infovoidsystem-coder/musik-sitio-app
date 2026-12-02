<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli' || count($argv) !== 3
    || !filter_var($argv[1], FILTER_VALIDATE_EMAIL)
    || !filter_var($argv[2], FILTER_VALIDATE_URL)
    || parse_url($argv[2], PHP_URL_SCHEME) !== 'https' || parse_url($argv[2], PHP_URL_FRAGMENT) !== null) {
    exit("Uso: php bin/activation-link.php correo https://portal.example/\n");
}

$db = null;
try {
    $configPath = getenv('MUSIK_PORTAL_CONFIG');
    if (!$configPath || !is_readable($configPath)) {
        throw new RuntimeException('Configurá MUSIK_PORTAL_CONFIG.');
    }
    $config = require $configPath;
    $db = new PDO($config['dsn'], $config['db_user'], $config['db_password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $db->exec("SET time_zone = '+00:00'");
    $db->beginTransaction();
    $find = $db->prepare('SELECT id FROM accounts WHERE email = ? AND activated_at IS NULL FOR UPDATE');
    $find->execute([$argv[1]]);
    $id = $find->fetchColumn();
    if ($id === false) {
        throw new DomainException('La cuenta no existe o ya fue activada.');
    }
    $invalidate = $db->prepare('UPDATE activation_tokens SET used_at=CURRENT_TIMESTAMP WHERE account_id=? AND used_at IS NULL');
    $invalidate->execute([$id]);
    $token = bin2hex(random_bytes(32));
    $store = $db->prepare('INSERT INTO activation_tokens (token_hash, account_id, expires_at)
                           VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 24 HOUR))');
    $store->execute([hash('sha256', $token, true), $id]);
    $db->commit();
    echo $argv[2] . '#activar=' . $token . "\n";
} catch (Throwable $error) {
    if ($db?->inTransaction()) {
        $db->rollBack();
    }
    $message = $error instanceof PDOException ? 'No se pudo emitir el enlace.' : $error->getMessage();
    fwrite(STDERR, $message . "\n");
    exit(1);
}
