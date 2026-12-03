<?php
declare(strict_types=1);

function membershipData(PDO $db): array
{
    return [
        'plans' => $db->query('SELECT id, name, description, price_ars, active FROM membership_plans ORDER BY name')->fetchAll(),
        'memberships' => $db->query('SELECT m.id,m.user_id,m.plan_id,m.status,m.starts_at,m.ends_at,m.payment_verified_at,a.email,p.full_name,mp.name
            FROM memberships m JOIN accounts a ON a.id=m.user_id JOIN profiles p ON p.id=m.user_id
            JOIN membership_plans mp ON mp.id=m.plan_id ORDER BY m.created_at DESC LIMIT 500')->fetchAll(),
    ];
}

function saveMembershipPlan(PDO $db, array $data): array
{
    $id = $data['id'] ?? '';
    $name = trim((string) ($data['name'] ?? ''));
    $price = (string) ($data['price_ars'] ?? '');
    $description = trim((string) ($data['description'] ?? ''));
    if (($id !== '' && !validPortalId($id)) || $name === '' || strlen($name) > 190 || strlen($description) > 8000
        || !preg_match('/\A\d{1,10}(\.\d{1,2})?\z/', $price)) {
        throw new InvalidArgumentException('Revisá el nombre y el precio en pesos.');
    }
    $values = [$name,$description,$price,!empty($data['active']) ? 1 : 0];
    if ($id !== '') {
        $db->prepare('UPDATE membership_plans SET name=?,description=?,price_ars=?,active=? WHERE id=?')->execute([...$values,$id]);
    } else {
        $id=portalId();
        $db->prepare('INSERT INTO membership_plans (name,description,price_ars,active,id) VALUES (?,?,?,?,?)')->execute([...$values,$id]);
    }
    return ['id' => $id];
}

function saveMembership(PDO $db, array $data): array
{
    $id = $data['id'] ?? '';
    $student = $data['user_id'] ?? null;
    $plan = $data['plan_id'] ?? null;
    $status = $data['status'] ?? null;
    $verified = ($data['payment_verified_at'] ?? '') === '1';
    $ends = (string) ($data['ends_on'] ?? '');
    $local = new DateTimeZone('America/Argentina/Buenos_Aires');
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $ends, $local);
    if (($id !== '' && !validPortalId($id)) || !validPortalId($student) || !validPortalId($plan)
        || !in_array($status, ['active','pending','paused','cancelled','expired'], true)
        || ($ends !== '' && (!$date || $date->format('Y-m-d') !== $ends))) {
        throw new InvalidArgumentException('Revisá el alumno, el plan y la vigencia.');
    }
    $until = $date ? $date->setTime(23,59,59)->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s') : null;
    $query = $db->prepare("SELECT a.id FROM accounts a JOIN profiles p ON p.id=a.id WHERE a.id=? AND a.role='student'");
    $query->execute([$student]);
    if (!$query->fetchColumn()) throw new DomainException('Elegí una cuenta de alumno disponible.');
    $query = $db->prepare('SELECT price_ars FROM membership_plans WHERE id=?');
    $query->execute([$plan]);
    $price = $query->fetchColumn();
    if ($price === false) throw new DomainException('Elegí un plan disponible.');
    if ($verified && (float) $price <= 0) throw new DomainException('Definí el arancel del plan antes de confirmar un pago.');
    if ($id !== '') {
        $query = $db->prepare('SELECT id FROM memberships WHERE id=? AND user_id=?');
        $query->execute([$id,$student]);
        if (!$query->fetchColumn()) throw new DomainException('Para asignar otro alumno, creá una asignación nueva.');
        $db->prepare("UPDATE memberships SET
            payment_verified_at=IF(?=1,IF(plan_id=?,COALESCE(payment_verified_at,CURRENT_TIMESTAMP),CURRENT_TIMESTAMP),NULL),
            plan_id=?, status=?, ends_at=?,
            starts_at=IF(?='active',COALESCE(starts_at,CURRENT_TIMESTAMP),starts_at) WHERE id=? AND user_id=?")
            ->execute([$verified ? 1 : 0,$plan,$plan,$status,$until,$status,$id,$student]);
    } else {
        $id=portalId();
        $db->prepare("INSERT INTO memberships (id,user_id,plan_id,status,starts_at,ends_at,payment_verified_at)
            VALUES (?,?,?,?,IF(?='active',CURRENT_TIMESTAMP,NULL),?,IF(?=1,CURRENT_TIMESTAMP,NULL))")
            ->execute([$id,$student,$plan,$status,$status,$until,$verified ? 1 : 0]);
    }
    return ['id' => $id];
}
