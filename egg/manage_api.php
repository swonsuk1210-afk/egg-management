<?php
/* 거래처 관리 API (관리자 전용)
 * - 로그인 확인은 기존 egg_api.php 에 물어봐서 처리 (관리자만 통과)
 * - 자료: manage_data/clients.json, 사진: manage_data/client_photos/
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$DIR   = __DIR__ . '/manage_data';
$FILE  = $DIR . '/clients.json';
$PHOTO = $DIR . '/client_photos';
if (!is_dir($PHOTO)) @mkdir($PHOTO, 0755, true);
if (!file_exists($DIR . '/.htaccess')) @file_put_contents($DIR . '/.htaccess', "Require all denied\nDeny from all\n");

function out($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function fail($m) { out(['ok' => false, 'error' => $m]); }

/* 관리자인지 확인: ① 같은 폴더 egg_data/db.php 의 로그인 기록을 직접 읽음 ② 안 되면 egg_api.php 에 물어봄 */
function isUserToken($token) {
  if (!$token || !preg_match('/^[A-Za-z0-9._\-]{8,200}$/', $token)) return false;
  $txt = @file_get_contents(__DIR__ . '/egg_data/db.php');
  $g = "<?php exit; ?>\n";
  if ($txt !== false && strpos($txt, $g) === 0) $txt = substr($txt, strlen($g));
  $j = $txt ? json_decode($txt, true) : null;
  $s = is_array($j) && isset($j['sessions'][$token]) ? $j['sessions'][$token] : null;
  return is_array($s) && (!isset($s['exp']) || $s['exp'] > time());
}
function isAdminToken($token) {
  if (!$token || !preg_match('/^[A-Za-z0-9._\-]{8,200}$/', $token)) return false;
  $db = __DIR__ . '/egg_data/db.php';
  if (is_file($db)) {
    $txt = @file_get_contents($db);
    $g = "<?php exit; ?>\n";
    if (strpos($txt, $g) === 0) $txt = substr($txt, strlen($g));
    $j = json_decode($txt, true);
    if (is_array($j) && isset($j['sessions'])) {
      $s = isset($j['sessions'][$token]) ? $j['sessions'][$token] : null;
      return is_array($s) && ($s['role'] ?? '') === 'admin' && (!isset($s['exp']) || $s['exp'] > time());
    }
  }
  $cache = sys_get_temp_dir() . '/egg_cli_' . md5($token);
  if (file_exists($cache) && time() - filemtime($cache) < 300) return true;
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
  $url = ($https ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . rtrim(dirname($_SERVER['SCRIPT_NAME']), '/\\') . '/egg_api.php';
  $body = json_encode(['action' => 'users', 'token' => $token]);
  $ctx = stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\n", 'content' => $body, 'timeout' => 8, 'ignore_errors' => true],
                                'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]]);
  $r = @file_get_contents($url, false, $ctx);
  $j = $r ? json_decode($r, true) : null;
  $ok = is_array($j) && !empty($j['ok']) && (!isset($j['me']['role']) || $j['me']['role'] === 'admin');
  if ($ok) @touch($cache);
  return $ok;
}

function loadAll($FILE) {
  if (!file_exists($FILE)) return [];
  $a = json_decode(@file_get_contents($FILE), true);
  return is_array($a) ? $a : [];
}
function saveAll($FILE, $list) {
  $tmp = $FILE . '.tmp';
  file_put_contents($tmp, json_encode(array_values($list), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
  rename($tmp, $FILE);
}
function clean($v, $n = 500) { return mb_substr(trim((string)$v), 0, $n); }

/* 사진 보기 (img 태그용 GET) */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['photo'])) {
  if (!isAdminToken($_GET['t'] ?? '')) { http_response_code(403); exit; }
  $f = basename($_GET['photo']);
  $p = $PHOTO . '/' . $f;
  if (!preg_match('/^[a-z0-9_]+\.(jpg|png|webp)$/', $f) || !file_exists($p)) { http_response_code(404); exit; }
  $ext = pathinfo($p, PATHINFO_EXTENSION);
  header('Content-Type: ' . ($ext === 'png' ? 'image/png' : ($ext === 'webp' ? 'image/webp' : 'image/jpeg')));
  header('Cache-Control: private, max-age=86400');
  readfile($p); exit;
}

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) fail('잘못된 요청');
if (($in['action'] ?? '') === 'names') {   // 거래처 이름만 (로그인한 직원 누구나)
  if (!isUserToken($in['token'] ?? '')) fail('login');
  $names = array_values(array_filter(array_map(function ($c) { return $c['name'] ?? ''; }, loadAll($FILE))));
  out(['ok' => true, 'names' => $names]);
}
if (!isAdminToken($in['token'] ?? '')) fail('admin');
$act = $in['action'] ?? '';

$FIELDS = ['name' => 100, 'bizNo' => 20, 'ceo' => 50, 'bizType' => 50, 'bizItem' => 100, 'addr' => 200, 'shipAddr' => 200,
           'manager' => 50, 'tel' => 30, 'phone' => 30, 'fax' => 30, 'email' => 100, 'pay' => 30, 'payDay' => 30,
           'since' => 20, 'taxType' => 10, 'memo' => 2000];

$fp = fopen($FILE . '.lock', 'c'); flock($fp, LOCK_EX);
$list = loadAll($FILE);

$CO = $DIR . '/company.json';
function loadCo($CO) { $a = file_exists($CO) ? json_decode(@file_get_contents($CO), true) : null; return is_array($a) ? $a : new stdClass(); }

$LG = $DIR . '/ledger.json';
$DF = $DIR . '/defprice.json';  // 기본 단가 · 품목별 과세/면세 (거래처 단가가 없을 때 사용)
function loadDf($DF) {
  $a = file_exists($DF) ? json_decode(@file_get_contents($DF), true) : null; $a = is_array($a) ? $a : [];
  $h = isset($a['hist']) && is_array($a['hist']) ? $a['hist'] : [];
  if (!$h && !empty($a['prices'])) $h = [['from' => '2000-01-01', 'prices' => $a['prices']]];   // 예전 기본 단가 → 첫 기준가로
  foreach ($h as $i => $v) $h[$i]['prices'] = (object)($v['prices'] ?? []);
  return ['taxed' => (object)($a['taxed'] ?? []), 'hist' => array_values($h), 'adj' => (object)($a['adj'] ?? [])];
}
function loadLg($LG) { $a = file_exists($LG) ? json_decode(@file_get_contents($LG), true) : null; return is_array($a) ? $a : []; }
function saveLg($LG, $a) { file_put_contents($LG . '.tmp', json_encode(array_values($a), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX); rename($LG . '.tmp', $LG); }
function lgRow($e) {
  $t = in_array($e['type'] ?? '', ['sale', 'pay', 'adj'], true) ? $e['type'] : '';
  $d = preg_match('/^\d{4}-\d{2}-\d{2}$/', $e['date'] ?? '') ? $e['date'] : '';
  if (!$t || !$d || !preg_match('/^c[0-9a-z]+$/', $e['cid'] ?? '')) return null;
  return ['id' => 'l' . base_convert((string)(time() * 1000 + random_int(0, 99999)), 10, 36) . random_int(10, 99), 'cid' => $e['cid'], 'type' => $t, 'date' => $d,
          'amount' => (int)round((float)($e['amount'] ?? 0)), 'month' => preg_match('/^\d{4}-\d{2}$/', $e['month'] ?? '') ? $e['month'] : '',
          'memo' => clean($e['memo'] ?? '', 200), 'at' => date('Y-m-d H:i')];
}

if ($act === 'list') out(['ok' => true, 'list' => $list, 'company' => loadCo($CO), 'ledger' => loadLg($LG), 'def' => loadDf($DF)]);

if ($act === 'ledgeradd') {       // entries: [{cid,type,date,amount,month,memo}] · replaceMonth: 같은 달 매출 마감은 바꿔치기
  $lg = loadLg($LG); $n = 0;
  foreach (($in['entries'] ?? []) as $e) {
    $r = lgRow($e); if (!$r) continue;
    if ($r['type'] === 'sale' && $r['month']) $lg = array_values(array_filter($lg, function ($x) use ($r) { return !($x['type'] === 'sale' && $x['cid'] === $r['cid'] && ($x['month'] ?? '') === $r['month']); }));
    $lg[] = $r; $n++;
  }
  if (!$n) fail('저장할 내용이 없어요');
  saveLg($LG, $lg); out(['ok' => true, 'ledger' => $lg]);
}
if ($act === 'ledgerdel') {
  $id = $in['id'] ?? ''; $lg = loadLg($LG);
  $lg = array_values(array_filter($lg, function ($x) use ($id) { return $x['id'] !== $id; }));
  saveLg($LG, $lg); out(['ok' => true, 'ledger' => $lg]);
}
if ($act === 'prices') {          // 단가표 일괄 저장: {cid: [{name,price}]}
  $map = $in['map'] ?? [];
  foreach ($list as $i => $x) if (isset($map[$x['id']]) && is_array($map[$x['id']])) {
    $p = [];
    foreach ($map[$x['id']] as $q) { $pn = clean($q['name'] ?? '', 50); if ($pn !== '' && (int)($q['price'] ?? 0) > 0) $p[] = ['name' => $pn, 'price' => (int)$q['price']]; }
    $list[$i]['prices'] = array_slice($p, 0, 50); $list[$i]['updated'] = date('Y-m-d H:i');
  }
  saveAll($FILE, $list); out(['ok' => true, 'list' => $list]);
}

if ($act === 'defprice') {        // 기준가(날짜별) · 품목 과세/면세 · 거래처별 조정 저장
  $d = $in['def'] ?? []; $tx = []; $hist = []; $adj = [];
  foreach ((array)($d['taxed'] ?? []) as $k => $v) { $k = clean($k, 50); if ($k !== '') $tx[$k] = (bool)$v; }
  foreach ((array)($d['hist'] ?? []) as $v) {
    $f = $v['from'] ?? ''; if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $f)) continue;
    $pr = [];
    foreach ((array)($v['prices'] ?? []) as $k => $x) { $k = clean($k, 50); $x = (int)$x; if ($k !== '' && $x > 0 && $x < 100000000) $pr[$k] = $x; }
    $hist[$f] = ['from' => $f, 'prices' => (object)$pr];                 // 같은 날짜는 하나만
  }
  ksort($hist);
  foreach ((array)($d['adj'] ?? []) as $k => $x) { $k = clean($k, 100); $x = (int)$x; if ($k !== '' && $x !== 0 && abs($x) <= 1000) $adj[$k] = $x; }
  if (count($tx) > 500 || count($hist) > 300 || count($adj) > 1000) fail('저장할 내용이 너무 많아요');
  file_put_contents($DF, json_encode(['taxed' => (object)$tx, 'hist' => array_values($hist), 'adj' => (object)$adj], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
  out(['ok' => true, 'def' => loadDf($DF)]);
}

if ($act === 'company') {         // 우리 회사(공급자) 정보 저장
  $c = $in['company'] ?? []; $row = [];
  foreach (['name' => 100, 'bizNo' => 20, 'ceo' => 50, 'bizType' => 50, 'bizItem' => 100, 'addr' => 200, 'tel' => 30, 'email' => 100, 'bank' => 100] as $k => $n) $row[$k] = clean($c[$k] ?? '', $n);
  file_put_contents($CO, json_encode($row, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
  out(['ok' => true, 'company' => $row]);
}

if ($act === 'save') {
  $c = $in['client'] ?? [];
  $name = clean($c['name'] ?? '', 100);
  if ($name === '') fail('상호를 입력해 주세요');
  $id = preg_match('/^c[0-9a-z]+$/', $c['id'] ?? '') ? $c['id'] : '';
  $row = null; $idx = -1;
  foreach ($list as $i => $x) if ($id && $x['id'] === $id) { $row = $x; $idx = $i; }
  if (!$row) { $row = ['id' => 'c' . base_convert((string)(time() * 1000 + random_int(0, 999)), 10, 36), 'photos' => [], 'created' => date('Y-m-d H:i')]; }
  foreach ($FIELDS as $k => $n) $row[$k] = clean($c[$k] ?? '', $n);
  $prices = [];
  foreach (($c['prices'] ?? []) as $p) { $pn = clean($p['name'] ?? '', 50); if ($pn !== '') $prices[] = ['name' => $pn, 'price' => max(0, (int)($p['price'] ?? 0))]; }
  $row['prices'] = array_slice($prices, 0, 50);
  $row['updated'] = date('Y-m-d H:i');
  if ($idx >= 0) $list[$idx] = $row; else $list[] = $row;
  saveAll($FILE, $list);
  out(['ok' => true, 'client' => $row, 'list' => $list]);
}

if ($act === 'delete') {
  $id = $in['id'] ?? '';
  foreach ($list as $i => $x) if ($x['id'] === $id) {
    foreach (($x['photos'] ?? []) as $ph) @unlink($PHOTO . '/' . basename($ph['file']));
    array_splice($list, $i, 1); saveAll($FILE, $list);
    out(['ok' => true, 'list' => $list]);
  }
  fail('거래처를 찾을 수 없어요');
}

if ($act === 'photo') {           // data: dataURL(jpg/png/webp, 화면에서 줄여서 보냄)
  $id = $in['id'] ?? '';
  if (!preg_match('/^data:image\/(jpeg|png|webp);base64,(.+)$/', $in['data'] ?? '', $m)) fail('사진 형식이 맞지 않아요');
  $bin = base64_decode($m[2]);
  if (!$bin || strlen($bin) > 3 * 1024 * 1024) fail('사진이 너무 커요 (3MB 이하)');
  foreach ($list as $i => $x) if ($x['id'] === $id) {
    if (count($x['photos'] ?? []) >= 20) fail('사진은 20장까지예요');
    $ext = $m[1] === 'jpeg' ? 'jpg' : $m[1];
    $f = $id . '_' . base_convert((string)(time() * 1000 + random_int(0, 999)), 10, 36) . '.' . $ext;
    file_put_contents($PHOTO . '/' . $f, $bin);
    $list[$i]['photos'][] = ['file' => $f, 'label' => clean($in['label'] ?? '', 30), 'at' => date('Y-m-d H:i')];
    saveAll($FILE, $list);
    out(['ok' => true, 'client' => $list[$i], 'list' => $list]);
  }
  fail('거래처를 찾을 수 없어요');
}

if ($act === 'delphoto') {
  $id = $in['id'] ?? ''; $f = basename($in['file'] ?? '');
  foreach ($list as $i => $x) if ($x['id'] === $id) {
    $list[$i]['photos'] = array_values(array_filter($x['photos'] ?? [], function ($p) use ($f) { return $p['file'] !== $f; }));
    @unlink($PHOTO . '/' . $f); saveAll($FILE, $list);
    out(['ok' => true, 'client' => $list[$i], 'list' => $list]);
  }
  fail('거래처를 찾을 수 없어요');
}

fail('알 수 없는 요청');
