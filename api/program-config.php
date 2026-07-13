<?php
declare(strict_types=1);

const DEFAULT_CONFIG = [
    'startDate' => '2026-05-11',
    'settingsVersion' => '2026-05-11-server-v1',
    'updatedAt' => null,
    'content' => null,
];

// Hash for password: IBV-reset-2026!
// In production, replace this hash if the admin password changes.
const PASSWORD_HASH = '$2y$10$XAPOKTqz304q41QpFurXueYU0nwrB5AfbT6E3U3lOXY4VtgCnXMcm';

$configPath = __DIR__ . '/program-config.json';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'POST') {
    handlePost($configPath);
    exit;
}

handleGet($configPath);

function handleGet(string $configPath): void
{
    $config = readConfig($configPath);

    header('Content-Type: application/javascript; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');

    echo 'window.SERVER_PROGRAM_CONFIG = ';
    echo json_encode($config, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    echo ';';
}

function handlePost(string $configPath): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

    $payload = json_decode((string) file_get_contents('php://input'), true);

    if (!is_array($payload)) {
        respondJson(false, 'Neplatný JSON body.');
    }

    $password = (string) ($payload['password'] ?? '');
    $startDate = (string) ($payload['startDate'] ?? '');
    $existingConfig = readConfig($configPath);

    if (!password_verify($password, PASSWORD_HASH)) {
        respondJson(false, 'Nesprávne heslo.');
    }

    if (!isValidMonday($startDate)) {
        respondJson(false, 'Dátum musí byť platný pondelok vo formáte YYYY-MM-DD.');
    }

    $content = $existingConfig['content'] ?? null;

    if (array_key_exists('content', $payload)) {
        if (!isValidContent($payload['content'])) {
            respondJson(false, 'Texty nemajú platnú štruktúru.');
        }

        $content = $payload['content'];
    }

    $config = [
        'startDate' => $startDate,
        'settingsVersion' => $startDate . '-server-v' . time(),
        'updatedAt' => gmdate('c'),
        'content' => $content,
    ];

    if (!writeConfig($configPath, $config)) {
        respondJson(false, 'Config súbor sa nepodarilo zapísať. Skontroluj práva na api/program-config.json.');
    }

    echo json_encode([
        'ok' => true,
        'config' => $config,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

function readConfig(string $configPath): array
{
    if (!is_file($configPath)) {
        return DEFAULT_CONFIG;
    }

    $raw = file_get_contents($configPath);
    $config = json_decode((string) $raw, true);

    if (!is_array($config)) {
        return DEFAULT_CONFIG;
    }

    $startDate = (string) ($config['startDate'] ?? '');
    $settingsVersion = (string) ($config['settingsVersion'] ?? '');

    if (!isValidMonday($startDate) || $settingsVersion === '') {
        return DEFAULT_CONFIG;
    }

    $content = $config['content'] ?? null;

    return [
        'startDate' => $startDate,
        'settingsVersion' => $settingsVersion,
        'updatedAt' => $config['updatedAt'] ?? null,
        'content' => isValidContent($content) ? $content : null,
    ];
}

function writeConfig(string $configPath, array $config): bool
{
    $handle = fopen($configPath, 'c+');

    if ($handle === false) {
        return false;
    }

    try {
        if (!flock($handle, LOCK_EX)) {
            return false;
        }

        ftruncate($handle, 0);
        rewind($handle);
        fwrite($handle, json_encode($config, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        fflush($handle);
        flock($handle, LOCK_UN);
        return true;
    } finally {
        fclose($handle);
    }
}

function isValidMonday(string $dateKey): bool
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateKey)) {
        return false;
    }

    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $dateKey);

    if (!$date || $date->format('Y-m-d') !== $dateKey) {
        return false;
    }

    return $date->format('N') === '1';
}

function isValidContent(mixed $content): bool
{
    if (!is_array($content) || count($content) === 0) {
        return false;
    }

    foreach ($content as $week) {
        if (!is_array($week)) {
            return false;
        }

        if (!isNonEmptyString($week['name'] ?? null) || !is_array($week['reflections'] ?? null) || count($week['reflections']) === 0) {
            return false;
        }

        foreach ($week['reflections'] as $reflection) {
            if (!is_array($reflection)) {
                return false;
            }

            if (!isNonEmptyString($reflection['question'] ?? null) || !array_key_exists('support', $reflection) || !is_string($reflection['support'])) {
                return false;
            }

            if (array_key_exists('interaction', $reflection) && !isValidInteraction($reflection['interaction'])) {
                return false;
            }
        }
    }

    return true;
}

function isValidInteraction(mixed $interaction): bool
{
    if (!is_array($interaction)) {
        return false;
    }

    if (array_key_exists('prompt', $interaction) && !is_string($interaction['prompt'])) {
        return false;
    }

    if (array_key_exists('options', $interaction) && !isStringList($interaction['options'])) {
        return false;
    }

    if (array_key_exists('followUp', $interaction)) {
        $followUp = $interaction['followUp'];

        if (!is_array($followUp)) {
            return false;
        }

        if (array_key_exists('prompt', $followUp) && !is_string($followUp['prompt'])) {
            return false;
        }

        if (array_key_exists('options', $followUp) && !isStringList($followUp['options'])) {
            return false;
        }
    }

    return true;
}

function isStringList(mixed $value): bool
{
    if (!is_array($value)) {
        return false;
    }

    foreach ($value as $item) {
        if (!is_string($item)) {
            return false;
        }
    }

    return true;
}

function isNonEmptyString(mixed $value): bool
{
    return is_string($value) && trim($value) !== '';
}

function respondJson(bool $ok, string $error): void
{
    http_response_code($ok ? 200 : 400);
    echo json_encode([
        'ok' => $ok,
        'error' => $error,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}
