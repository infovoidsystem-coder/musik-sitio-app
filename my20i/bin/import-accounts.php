<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/admin.php';

const PROFILE_FIELDS = [
    'full_name', 'artist_name', 'avatar_url', 'phone', 'document_number', 'birth_date',
    'address', 'emergency_contact', 'current_course', 'membership_label', 'account_status',
    'admin_notes', 'access_mode', 'access_ends_at', 'content_enabled', 'club_admission',
];

function csvAccounts(string $path): array
{
    $file = fopen($path, 'rb');
    if (!$file) {
        throw new RuntimeException('No se pudo abrir la exportación.');
    }
    $headers = fgetcsv($file, 0, ',', '"', '');
    if (!$headers) {
        throw new InvalidArgumentException('La exportación no tiene encabezados.');
    }
    $headers[0] = preg_replace('/^\xEF\xBB\xBF/', '', $headers[0]);
    if (array_diff(array_merge(['id', 'email', 'role', 'created_at'], PROFILE_FIELDS), $headers)) {
        throw new InvalidArgumentException('Faltan campos de la exportación de cuentas.');
    }
    $accounts = [];
    while (($row = fgetcsv($file, 0, ',', '"', '')) !== false) {
        if ($row === [null]) {
            continue;
        }
        if (count($row) !== count($headers)) {
            throw new InvalidArgumentException('La exportación tiene una fila incompleta.');
        }
        $record = array_combine($headers, $row);
        if (!validPortalId($record['id']) || !filter_var($record['email'], FILTER_VALIDATE_EMAIL)
            || !in_array($record['role'], ['student', 'admin'], true)) {
            throw new InvalidArgumentException('La exportación tiene una cuenta inválida.');
        }
        $accounts[] = array_map(static fn($value) => $value === '' ? null : $value, $record);
    }
    fclose($file);
    return $accounts;
}

if (PHP_SAPI !== 'cli' || count($argv) !== 2) {
    exit("Uso: php bin/import-accounts.php /ruta/privada/cuentas.csv\n");
}

$db = null;
try {
    $configPath = getenv('MUSIK_PORTAL_CONFIG');
    if (!$configPath || !is_readable($configPath)) {
        throw new RuntimeException('Configurá MUSIK_PORTAL_CONFIG.');
    }
    $config = require $configPath;
    $accounts = csvAccounts($argv[1]);
    $db = new PDO($config['dsn'], $config['db_user'], $config['db_password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $db->exec("SET time_zone = '+00:00'");
    $db->beginTransaction();
    $find = $db->prepare('SELECT id, email, role FROM accounts WHERE id = ? OR email = ? FOR UPDATE');
    $insertAccount = $db->prepare('INSERT INTO accounts (id,email,role,created_at) VALUES (?,?,?,?)');
    $insertProfile = $db->prepare('INSERT INTO profiles (id,' . implode(',', PROFILE_FIELDS) . ') VALUES ('
        . implode(',', array_fill(0, count(PROFILE_FIELDS) + 1, '?')) . ')');
    $imported = $skipped = 0;
    foreach ($accounts as $account) {
        $find->execute([$account['id'], $account['email']]);
        $matched = $find->fetchAll(PDO::FETCH_ASSOC);
        if ($matched) {
            if (count($matched) !== 1 || $matched[0]['id'] !== $account['id']
                || strcasecmp($matched[0]['email'], $account['email']) !== 0 || $matched[0]['role'] !== $account['role']) {
                throw new DomainException('Hay un conflicto de identidad. Se revirtió la importación.');
            }
            $skipped++;
            continue;
        }
        $insertAccount->execute([$account['id'], $account['email'], $account['role'], $account['created_at']]);
        $account['account_status'] ??= 'pendiente';
        $account['access_mode'] ??= 'automatic';
        $account['club_admission'] ??= 'none';
        $account['content_enabled'] = in_array(strtolower($account['content_enabled'] ?? 'true'), ['t', 'true', '1'], true) ? 1 : 0;
        $insertProfile->execute([$account['id'], ...array_map(static fn($field) => $account[$field], PROFILE_FIELDS)]);
        $imported++;
    }
    $db->commit();
    echo "Importadas: $imported. Ya existentes: $skipped.\n";
} catch (Throwable $error) {
    if ($db?->inTransaction()) {
        $db->rollBack();
    }
    $message = $error instanceof PDOException ? 'No se pudo guardar la exportación. Se revirtió la importación.' : $error->getMessage();
    fwrite(STDERR, $message . "\n");
    exit(1);
}
