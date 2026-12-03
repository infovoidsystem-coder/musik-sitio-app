<?php
declare(strict_types=1);

// Call with the account row locked inside a transaction.
function issueActivationToken(PDO $db, string $id): string
{
    $invalidate = $db->prepare('UPDATE activation_tokens SET used_at = CURRENT_TIMESTAMP
                                WHERE account_id = ? AND used_at IS NULL');
    $invalidate->execute([$id]);
    $token = bin2hex(random_bytes(32));
    $insert = $db->prepare('INSERT INTO activation_tokens (token_hash, account_id, expires_at)
                            VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 24 HOUR))');
    $insert->execute([hash('sha256', $token, true), $id]);
    return $token;
}

function activateUrl(string $base, string $token): string
{
    if (!safeContentUrl($base) || parse_url($base, PHP_URL_FRAGMENT) !== null) {
        throw new RuntimeException('Falta configurar la URL HTTPS del portal.');
    }
    return $base . '#activar=' . $token;
}

function createStudent(PDO $db, array $body, string $base): array
{
    $email = is_string($body['email'] ?? null) ? trim($body['email']) : '';
    $name = is_string($body['full_name'] ?? null) ? trim($body['full_name']) : '';
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254
        || $name === '' || strlen($name) > 150) {
        throw new InvalidArgumentException('Ingresá un nombre completo y un correo válido.');
    }
    $db->beginTransaction();
    try {
        $id = portalId();
        $insert = $db->prepare("INSERT INTO accounts (id, email, role) VALUES (?, ?, 'student')");
        try {
            $insert->execute([$id, $email]);
        } catch (PDOException $error) {
            if (($error->errorInfo[1] ?? null) === 1062) {
                throw new DomainException('Ya existe una cuenta con ese correo.');
            }
            throw $error;
        }
        $db->prepare('INSERT INTO profiles (id, full_name) VALUES (?, ?)')->execute([$id, $name]);
        $url = activateUrl($base, issueActivationToken($db, $id));
        $db->commit();
        return ['id' => $id, 'activation_url' => $url];
    } catch (Throwable $error) {
        $db->rollBack();
        throw $error;
    }
}

function renewStudentActivation(PDO $db, mixed $id, string $base): array
{
    if (!validPortalId($id)) {
        throw new InvalidArgumentException('Elegí una cuenta de alumno.');
    }
    $db->beginTransaction();
    try {
        $query = $db->prepare("SELECT id FROM accounts WHERE id = ? AND role = 'student'
                               AND activated_at IS NULL FOR UPDATE");
        $query->execute([$id]);
        if (!$query->fetchColumn()) {
            throw new DomainException('La cuenta ya está activada o no está disponible.');
        }
        $url = activateUrl($base, issueActivationToken($db, $id));
        $db->commit();
        return ['id' => $id, 'activation_url' => $url];
    } catch (Throwable $error) {
        $db->rollBack();
        throw $error;
    }
}
