<?php
/* 📢 공지 API
 * - 로그인한 사람 누구나: 공지 보기(list), 읽음 표시(read)
 * - 관리자만: 공지 쓰기·고치기(save), 지우기(delete), 읽은 사람 보기
 * - 자료: notice_data/notice.json (밖에서 못 열게 .htaccess 로 막음)
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$DIR  = __DIR__ . '/notice_data';
$FILE = $DIR . '/notice.json';
if (!is_dir($DIR)) @mkdir($DIR, 0755, true);
if (!file_exists($DIR . '/.htaccess')) @file_put_contents($DIR . '/.htaccess', "Require all denied\nDeny from all\n");
if (!file_exists($DIR . '/index.html')) @file_put_contents($DIR . '/index.html', '');

function out($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function fail($m) { out(['ok' => false, 'error' => $m]); }
function clean($v, $n = 500) { return mb_substr(trim((string)$v), 0, $n); }

/* 로그인한 사람 확인: egg_data/db.php 의 로그인 기록을 읽어서 이름·관리자 여부를 알아냄 */
function who($token) {
  if (!$token || !preg_match('/^[A-Za-z0-9._\-]{8,200}$/', $token)) return null;
  $txt = @file_get_contents(__DIR__ . '/egg_data/db.php');
  $g = "<?php exit; ?>\n";
  if ($txt !== false && strpos($txt, $g) === 0) $txt = substr($txt, strlen($g));
  $j = $txt ? json_decode($txt, true) : null;
  $s = is_array($j) && isset($j['sessions'][$token]) ? $j['sessions'][$token] : null;
  if (!is_array($s) || (isset($s['exp']) && $s['exp'] <= time())) return null;
  $role = $s['role'] ?? 'staff';
  if ($role === 'guest') return null;                       // 보기 모드(TV 등)는 공지 안 띄움
  $name = $role === 'admin' ? '관리자' : '공용 직원';
  if (!empty($s['uid'])) foreach (($j['users'] ?? []) as $u) if (($u['id'] ?? '') === $s['uid']) $name = $u['name'] ?? $name;
  return ['admin' => $role === 'admin', 'name' => $name];
}
function load($FILE) { $a = file_exists($FILE) ? json_decode(@file_get_contents($FILE), true) : null; return is_array($a) ? $a : []; }
function save($FILE, $a) { file_put_contents($FILE . '.tmp', json_encode(array_values($a), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX); rename($FILE . '.tmp', $FILE); }
/* 직원에게 보낼 모양 (관리자는 읽은 사람 명단까지) */
function view($n, $me) {
  $r = ['id' => $n['id'], 'title' => $n['title'], 'body' => $n['body'], 'level' => $n['level'], 'from' => $n['from'], 'to' => $n['to'], 'at' => $n['at'],
        'read' => isset($n['reads'][$me['name']])];
  if ($me['admin']) $r['reads'] = $n['reads'] ?: new stdClass();
  return $r;
}

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) fail('잘못된 요청');
$me = who($in['token'] ?? '');
if (!$me) fail('login');
$act = $in['action'] ?? 'list';

$fp = fopen($FILE . '.lock', 'c'); flock($fp, LOCK_EX);
$list = load($FILE);
$today = date('Y-m-d');
$active = function ($n) use ($today) { return ($n['from'] ?? '') <= $today && ($n['to'] ?? '9999') >= $today; };
$send = function () use (&$list, $me, $active) {
  $v = $me['admin'] ? $list : array_values(array_filter($list, $active));   // 직원: 지금 기간인 공지만
  usort($v, function ($a, $b) { return strcmp($b['at'], $a['at']); });
  out(['ok' => true, 'me' => $me, 'list' => array_map(function ($n) use ($me) { return view($n, $me); }, $v)]);
};

if ($act === 'list') $send();

if ($act === 'read') {
  $id = $in['id'] ?? '';
  foreach ($list as $i => $n) if ($n['id'] === $id && !isset($n['reads'][$me['name']])) { $list[$i]['reads'][$me['name']] = date('Y-m-d H:i'); save($FILE, $list); }
  $send();
}

if (!$me['admin']) fail('admin');

if ($act === 'save') {
  $n = $in['notice'] ?? [];
  $title = clean($n['title'] ?? '', 60); $body = clean($n['body'] ?? '', 2000);
  if ($title === '') fail('제목을 넣어 주세요');
  $from = preg_match('/^\d{4}-\d{2}-\d{2}$/', $n['from'] ?? '') ? $n['from'] : $today;
  $to   = preg_match('/^\d{4}-\d{2}-\d{2}$/', $n['to'] ?? '') ? $n['to'] : date('Y-m-d', strtotime('+7 days'));
  if ($to < $from) fail('끝나는 날이 시작일보다 빨라요');
  $row = ['title' => $title, 'body' => $body, 'level' => ($n['level'] ?? '') === 'important' ? 'important' : 'normal', 'from' => $from, 'to' => $to];
  $id = $n['id'] ?? '';
  $found = false;
  foreach ($list as $i => $x) if ($x['id'] === $id) {
    $found = true;
    $reset = !empty($n['resetReads']);                       // 내용을 크게 바꿨으면 다시 읽게
    $list[$i] = array_merge($x, $row, $reset ? ['reads' => [], 'at' => date('Y-m-d H:i')] : []);
  }
  if (!$found) { if (count($list) >= 200) fail('공지가 너무 많아요 (오래된 공지를 지워 주세요)'); $list[] = $row + ['id' => 'n' . bin2hex(random_bytes(6)), 'at' => date('Y-m-d H:i'), 'reads' => []]; }
  save($FILE, $list); $send();
}

if ($act === 'delete') {
  $id = $in['id'] ?? '';
  $list = array_values(array_filter($list, function ($x) use ($id) { return $x['id'] !== $id; }));
  save($FILE, $list); $send();
}

fail('알 수 없는 요청');
