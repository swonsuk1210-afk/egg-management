<?php
/* 팝업 공지 API
 * - 첫 화면(index)에서 누구나: 지금 띄울 공지 보기 (a=active), 사진 보기 (?photo=)
 * - 관리자만: 목록·저장·삭제 (로그인 확인은 egg_data/db.php 의 로그인 기록)
 * - 자료: notice_data/notices.json, 사진: notice_data/photos/
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$DIR   = __DIR__ . '/notice_data';
$FILE  = $DIR . '/notices.json';
$PHOTO = $DIR . '/photos';
if (!is_dir($PHOTO)) @mkdir($PHOTO, 0755, true);
if (!file_exists($DIR . '/.htaccess')) @file_put_contents($DIR . '/.htaccess', "Require all denied\nDeny from all\n");

function out($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function fail($m) { out(['ok' => false, 'error' => $m]); }
function clean($v, $n = 500) { return mb_substr(trim(str_replace("\r", '', (string)$v)), 0, $n); }
function loadAll($f) { $j = is_file($f) ? json_decode(file_get_contents($f), true) : []; return is_array($j) ? $j : []; }
function saveAll($f, $l) { $t = $f . '.tmp'; file_put_contents($t, json_encode(array_values($l), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX); rename($t, $f); }
function session_of($token) {
  if (!$token || !preg_match('/^[A-Za-z0-9._\-]{8,200}$/', $token)) return null;
  $txt = @file_get_contents(__DIR__ . '/egg_data/db.php');
  $g = "<?php exit; ?>\n";
  if ($txt !== false && strpos($txt, $g) === 0) $txt = substr($txt, strlen($g));
  $j = $txt ? json_decode($txt, true) : null;
  $s = is_array($j) && isset($j['sessions'][$token]) ? $j['sessions'][$token] : null;
  return (is_array($s) && (!isset($s['exp']) || $s['exp'] > time())) ? $s : null;
}
/* 지금 띄울 공지인가: 켜짐 + 시작일~끝날 안 */
function live($n) {
  $d = date('Y-m-d');
  return !empty($n['on']) && ($n['start'] ?? '') <= $d && (($n['end'] ?? '') === '' || $n['end'] >= $d);
}

$list = loadAll($FILE);

/* 사진 보기 (img 태그용 GET): 띄우는 중인 공지 사진은 누구나, 아니면 관리자만 */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['photo'])) {
  $f = basename($_GET['photo']);
  $p = $PHOTO . '/' . $f;
  if (!preg_match('/^[a-z0-9_]+\.(jpg|png|webp)$/', $f) || !file_exists($p)) { http_response_code(404); exit; }
  $pub = false;
  foreach ($list as $n) if (live($n) && in_array($f, $n['photos'] ?? [], true)) $pub = true;
  $s = session_of($_GET['t'] ?? '');
  if (!$pub && !($s && ($s['role'] ?? '') === 'admin')) { http_response_code(403); exit; }
  $ext = pathinfo($p, PATHINFO_EXTENSION);
  header('Content-Type: ' . ($ext === 'png' ? 'image/png' : ($ext === 'webp' ? 'image/webp' : 'image/jpeg')));
  header('Cache-Control: public, max-age=86400');
  readfile($p); exit;
}

/* 첫 화면: 지금 띄울 공지 (누구나) */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($_GET['a'] ?? '') === 'active') {
  $act = array_values(array_filter($list, 'live'));
  usort($act, function ($a, $b) { return strcmp($b['at'] ?? '', $a['at'] ?? ''); });
  out(['ok' => true, 'list' => $act]);
}

/* ---- 여기부터 관리자만 ---- */
$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) fail('잘못된 요청');
$s = session_of($in['token'] ?? '');
if (!$s) fail('로그인이 필요해요');
if (($s['role'] ?? '') !== 'admin') fail('관리자만 할 수 있어요');
$act = $in['action'] ?? '';

if ($act === 'list') out(['ok' => true, 'list' => $list]);

if ($act === 'save') {
  $id = preg_replace('/[^a-z0-9]/', '', (string)($in['id'] ?? ''));
  $idx = -1; foreach ($list as $i => $x) if ($x['id'] === $id) $idx = $i;
  $row = $idx >= 0 ? $list[$idx] : ['id' => 'n' . base_convert((string)(time() * 1000 + random_int(0, 999)), 10, 36), 'photos' => []];
  $row['type']  = ($in['type'] ?? '') === 'price' ? 'price' : 'notice';
  $row['title'] = clean($in['title'] ?? '', 60);
  if ($row['title'] === '') fail('제목을 넣어 주세요');
  $row['body']  = clean($in['body'] ?? '', 1000);
  $row['from']  = clean($in['from'] ?? '', 30);       // 예: 12/1(화) 출고부터
  $row['start'] = preg_match('/^\d{4}-\d{2}-\d{2}$/', $in['start'] ?? '') ? $in['start'] : date('Y-m-d');
  $row['end']   = preg_match('/^\d{4}-\d{2}-\d{2}$/', $in['end'] ?? '') ? $in['end'] : '';
  $row['on']    = !empty($in['on']);
  $rows = [];
  foreach (array_slice((array)($in['rows'] ?? []), 0, 20) as $r) {
    $nm = clean($r['name'] ?? '', 20); if ($nm === '') continue;
    $rows[] = ['name' => $nm, 'old' => (int)preg_replace('/\D/', '', (string)($r['old'] ?? '')), 'new' => (int)preg_replace('/\D/', '', (string)($r['new'] ?? ''))];
  }
  $row['rows'] = $row['type'] === 'price' ? $rows : [];
  /* 사진: keep = 남길 파일 이름, add = 새 사진(dataURL) */
  $keep = array_values(array_intersect($row['photos'], (array)($in['keep'] ?? [])));
  foreach (array_diff($row['photos'], $keep) as $f) @unlink($PHOTO . '/' . basename($f));
  foreach ((array)($in['add'] ?? []) as $d) {
    if (count($keep) >= 5) break;
    if (!preg_match('/^data:image\/(jpeg|png|webp);base64,(.+)$/', (string)$d, $m)) continue;
    $bin = base64_decode($m[2]); if (!$bin || strlen($bin) > 3 * 1024 * 1024) continue;
    $f = $row['id'] . '_' . base_convert((string)(time() * 1000 + random_int(0, 99999)), 10, 36) . '.' . ($m[1] === 'jpeg' ? 'jpg' : $m[1]);
    file_put_contents($PHOTO . '/' . $f, $bin); $keep[] = $f;
  }
  $row['photos'] = $keep;
  $row['at'] = date('Y-m-d H:i');
  $row['ver'] = ($row['ver'] ?? 0) + 1;                 // 고치면 다시 뜨게
  if ($idx >= 0) $list[$idx] = $row; else array_unshift($list, $row);
  saveAll($FILE, $list);
  out(['ok' => true, 'list' => $list]);
}

if ($act === 'onoff') {
  foreach ($list as $i => $x) if ($x['id'] === ($in['id'] ?? '')) { $list[$i]['on'] = !empty($in['on']); saveAll($FILE, $list); out(['ok' => true, 'list' => $list]); }
  fail('공지를 찾을 수 없어요');
}

if ($act === 'delete') {
  foreach ($list as $i => $x) if ($x['id'] === ($in['id'] ?? '')) {
    foreach ($x['photos'] ?? [] as $f) @unlink($PHOTO . '/' . basename($f));
    array_splice($list, $i, 1); saveAll($FILE, $list); out(['ok' => true, 'list' => $list]);
  }
  fail('공지를 찾을 수 없어요');
}
fail('알 수 없는 요청');
