<?php
/* =====================================================================
   계란 입출고 저장 창구 (카페24 등 PHP 호스팅용)
   ---------------------------------------------------------------------
   ▶ 올리는 방법: 이 파일을 egg-out.html, egg-in.html 과 "같은 폴더"에 올리세요.
   ▶ 데이터는 같은 폴더에 자동으로 생기는 egg_data/db.php 에 저장됩니다.
     (파일 앞에 <?php exit; ?> 가 붙어 있어서 주소로 열어도 내용이 안 보입니다)
   ▶ 처음 값: 회사 코드 1234 / 관리자 0000 (직원은 관리자가 등록) → 관리자로 로그인해서 꼭 바꾸세요.
   ▶ 매일 자동 백업: egg_data/backup/ (최근 14일)
   ▶ 비밀번호를 잊어버리면: FTP로 egg_data/db.php 를 지우면 처음 상태로 돌아갑니다.
     (저장 내역도 같이 지워지니, 먼저 관리자 💾 백업을 받아 두세요)
   ===================================================================== */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
date_default_timezone_set('Asia/Seoul');

define('DATA_DIR', __DIR__ . '/egg_data');
define('DB_FILE', DATA_DIR . '/db.php');
define('GUARD', "<?php exit; ?>\n");
define('SESSION_HOURS', 24 * 90);  // 로그인 유지: 마지막 사용 후 90일 (쓸 때마다 연장)
define('MAX_FAILS', 10);           // 비밀번호 10번 틀리면
define('LOCK_MINUTES', 10);        // 10분 동안 그 사람(계정)만 로그인 막기

function send($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function fail($msg, $code = 200) { http_response_code($code); send(array('ok' => false, 'error' => $msg)); }
function cut($s, $n) { $s = trim((string)$s); return function_exists('mb_substr') ? mb_substr($s, 0, $n, 'UTF-8') : substr($s, 0, $n * 3); }
function new_id($p) { return $p . bin2hex(function_exists('random_bytes') ? random_bytes(8) : openssl_random_pseudo_bytes(8)); }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('POST로만 사용할 수 있습니다', 405);
$raw = file_get_contents('php://input');
if (strlen($raw) > 4 * 1024 * 1024) fail('데이터가 너무 큽니다');
$req = json_decode($raw, true);
if (!is_array($req)) fail('요청 형식이 올바르지 않습니다');
$action = isset($req['action']) ? (string)$req['action'] : '';

/* ---------- 저장 폴더 준비 ---------- */
if (!is_dir(DATA_DIR) && !@mkdir(DATA_DIR, 0755, true)) fail('egg_data 폴더를 만들 수 없습니다. 호스팅 폴더 권한을 확인해 주세요');
if (!file_exists(DATA_DIR . '/.htaccess')) @file_put_contents(DATA_DIR . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nOrder deny,allow\nDeny from all\n</IfModule>\n");
if (!file_exists(DATA_DIR . '/index.html')) @file_put_contents(DATA_DIR . '/index.html', '');

/* ---------- 동시에 여러 명이 저장해도 안 꼬이게 잠금 ---------- */
$lock = fopen(DATA_DIR . '/db.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) fail('저장소를 잠글 수 없습니다');

function db_load() {
  if (is_file(DB_FILE)) {
    $txt = file_get_contents(DB_FILE);
    if (strpos($txt, GUARD) === 0) $txt = substr($txt, strlen(GUARD));
    $db = json_decode($txt, true);
    if (is_array($db)) {
      if (empty($db['viewcode'])) { $db['viewcode'] = password_hash('1234', PASSWORD_DEFAULT); $db['viewDefault'] = true; }   // 예전 파일: 회사 코드 기본값
      if (!isset($db['log'])) $db['log'] = array();
      return $db;
    }
    fail('저장 파일이 손상되었습니다. egg_data/db.php 를 확인해 주세요');
  }
  return array(
    'rev' => 0, 'out' => array(), 'in' => array(), 'vehicles' => array(),
    'pw' => array('staff' => password_hash('1111', PASSWORD_DEFAULT), 'admin' => password_hash('0000', PASSWORD_DEFAULT)),
    'pwDefault' => true, 'sessions' => array(), 'fails' => array(),
    'menu' => null, 'adjust' => array(), 'settings' => null,
    'viewcode' => password_hash('1234', PASSWORD_DEFAULT), 'viewDefault' => true, 'log' => array(),
  );
}
function db_save(&$db) {
  $tmp = DB_FILE . '.tmp';
  if (file_put_contents($tmp, GUARD . json_encode($db, JSON_UNESCAPED_UNICODE)) === false || !rename($tmp, DB_FILE)) fail('저장하지 못했습니다. 호스팅 용량·권한을 확인해 주세요');
}
/* ---------- 직원 권한 ---------- */
function perm_keys() { return array('view' => array('out', 'check', 'in', 'stock', 'car', 'partner', 'farm'),
  'act' => array('save', 'edit', 'inspect', 'approve', 'delete', 'print', 'carlog', 'caredit', 'partnernews', 'partneredit', 'farmedit')); }
function perm_all($v) { $k = perm_keys(); $p = array('view' => array(), 'act' => array()); foreach ($k['view'] as $x) $p['view'][$x] = $v; foreach ($k['act'] as $x) $p['act'][$x] = $v; return $p; }
function perm_default() { $p = perm_all(true); foreach (array('approve', 'delete', 'print', 'caredit', 'partneredit', 'farmedit') as $x) $p['act'][$x] = false; return $p; }
function clean_perms($in) { $k = perm_keys(); $p = perm_all(false); if (!is_array($in)) return perm_default();
  foreach ($k['view'] as $x) $p['view'][$x] = !empty($in['view'][$x]); foreach ($k['act'] as $x) $p['act'][$x] = !empty($in['act'][$x]); return $p; }
$PERMS = null; $ME = null; $role = '';
function can($k) { global $role, $PERMS; return $role === 'admin' || !empty($PERMS['act'][$k]); }
function can_view($k) { global $role, $PERMS; return $role === 'admin' || !empty($PERMS['view'][$k]); }
function need($k, $msg = '') { if (!can($k)) fail($msg !== '' ? $msg : '권한이 없습니다. 관리자에게 요청해 주세요'); }
function users_public($db) { $o = array(); foreach ((isset($db['users']) ? $db['users'] : array()) as $u) {
    $last = ''; $dev = 0;   // 그 직원의 로그인 기기 수와 마지막 사용 시각
    foreach ((isset($db['sessions']) ? $db['sessions'] : array()) as $se) if (!empty($se['uid']) && $se['uid'] === $u['id']) { $dev++; $l = isset($se['last']) ? $se['last'] : ''; if ($l > $last) $last = $l; }
    $o[] = array('id' => $u['id'], 'name' => $u['name'], 'active' => !empty($u['active']), 'perms' => clean_perms(isset($u['perms']) ? $u['perms'] : null),
      'created' => isset($u['created']) ? $u['created'] : '', 'pinAt' => isset($u['pinAt']) ? $u['pinAt'] : '', 'last' => $last, 'devices' => $dev,
      'rank' => isset($u['rank']) ? $u['rank'] : '', 'phone' => isset($u['phone']) ? $u['phone'] : ''); }
  return $o; }
function data_of($db, $extra = array()) {
  global $ME;
  $out = $db['out']; $in = $db['in'];
  if ($ME && $ME['role'] !== 'admin') {      // 볼 수 없는 장부는 보내지 않음
    if (!can_view('out') && !can_view('check') && !can_view('stock')) $out = array();
    if (!can_view('in') && !can_view('stock')) $in = array();
  }
  if ($ME) $extra['me'] = $ME;
  if (!empty($GLOBALS['DAYS'])) { $from = date('Y-m-d', time() - (int)$GLOBALS['DAYS'] * 86400); $keep = function ($e) use ($from) { return substr(isset($e['at']) ? $e['at'] : '', 0, 10) >= $from; };
    $out = array_values(array_filter($out, $keep)); $in = array_values(array_filter($in, $keep)); }
  return array_merge(array('ok' => true, 'rev' => $db['rev'], 'out' => $out, 'in' => $in, 'vehicles' => $db['vehicles'],
    'menu' => isset($db['menu']) ? $db['menu'] : null, 'adjust' => isset($db['adjust']) ? $db['adjust'] : array(),
    'settings' => isset($db['settings']) ? $db['settings'] : null), $extra);
}
function daily_backup($db) {     // 그날 처음 바뀔 때, 바뀌기 전 상태를 하루 1개 보관 (최근 14일)
  $dir = DATA_DIR . '/backup'; if (!is_dir($dir)) @mkdir($dir, 0755, true); if (!is_dir($dir)) return;
  if (!file_exists($dir . '/index.html')) @file_put_contents($dir . '/index.html', '');
  $f = $dir . '/db-' . date('Ymd') . '.php'; if (file_exists($f)) return;
  unset($db['sessions'], $db['fails']);
  @file_put_contents($f, GUARD . json_encode($db, JSON_UNESCAPED_UNICODE));
  $all = glob($dir . '/db-*.php'); if ($all && count($all) > 14) { sort($all); foreach (array_slice($all, 0, count($all) - 14) as $o) @unlink($o); }
}
function ranks_of($db) { return (isset($db['ranks']) && is_array($db['ranks'])) ? $db['ranks'] : array('대표', '실장', '반장', '직원', '기사'); }
function clean_ranks($in) { $o = array(); foreach ((array)$in as $r) { $r = cut($r, 20); if ($r !== '' && !in_array($r, $o, true)) $o[] = $r; if (count($o) >= 30) break; } return $o; }
function logit(&$db, $act, $detail = '') {
  global $ME;
  if (!isset($db['log']) || !is_array($db['log'])) $db['log'] = array();
  $row = array('at' => date('Y-m-d H:i'), 'who' => $ME ? $ME['name'] : '-', 'uid' => ($ME && !empty($ME['uid'])) ? $ME['uid'] : ($ME && $ME['role'] === 'admin' ? 'admin' : ''), 'act' => $act, 'detail' => cut($detail, 160));
  $db['log'][] = $row;
  if (count($db['log']) > 1500) $db['log'] = array_slice($db['log'], -1500);
  // 월별 활동 기록 파일 (egg_data/log/2026-11.php) — 직원 현황 화면에서 오래된 기록도 볼 수 있게
  $dir = DATA_DIR . '/log'; if (!is_dir($dir)) @mkdir($dir, 0755, true);
  if (is_dir($dir)) { if (!file_exists($dir . '/index.html')) @file_put_contents($dir . '/index.html', '');
    $f = $dir . '/' . date('Y-m') . '.php'; $line = json_encode($row, JSON_UNESCAPED_UNICODE) . "\n";
    @file_put_contents($f, (file_exists($f) ? '' : GUARD) . $line, FILE_APPEND | LOCK_EX); }
}
function log_month($db, $ym) {   // 그 달 활동 기록 (월별 파일 + 아직 파일이 없던 때의 기록)
  $rows = array(); $seen = array();
  $f = DATA_DIR . '/log/' . $ym . '.php';
  if (is_file($f)) foreach (explode("\n", (string)file_get_contents($f)) as $ln) { $r = json_decode($ln, true); if (is_array($r) && isset($r['at'])) { $rows[] = $r; $seen[$r['at'] . '|' . $r['act'] . '|' . $r['who'] . '|' . $r['detail']] = 1; } }
  foreach ((isset($db['log']) ? $db['log'] : array()) as $r) if (substr($r['at'], 0, 7) === $ym && !isset($seen[$r['at'] . '|' . $r['act'] . '|' . $r['who'] . '|' . (isset($r['detail']) ? $r['detail'] : '')])) $rows[] = $r;
  usort($rows, function ($a, $b) { return strcmp($b['at'], $a['at']); });
  return $rows;
}
function changed(&$db) { daily_backup($db); $db['rev'] = (int)$db['rev'] + 1; db_save($db); }
function clean_farm($fm, $by) {
  if (!is_array($fm) || !isset($fm['houses']) || !is_array($fm['houses'])) return null;
  $hs = array();
  foreach ($fm['houses'] as $h) { if (!is_array($h)) continue; $hs[] = array('name' => cut(isset($h['name']) ? $h['name'] : '', 30), 'hatch' => cut(isset($h['hatch']) ? $h['hatch'] : '', 10), 'hens' => max(0, (int)(isset($h['hens']) ? $h['hens'] : 0))); if (count($hs) >= 60) break; }
  $num = function ($k, $d) use ($fm) { return isset($fm[$k]) && is_numeric($fm[$k]) ? (float)$fm[$k] : $d; };
  return array('sample' => false, 'crack' => $num('crack', 2), 'other' => $num('other', 1), 'mort' => $num('mort', 0.1), 'calib' => $num('calib', 1), 'houses' => $hs, 'at' => isset($fm['at']) ? cut($fm['at'], 20) : date('Y-m-d H:i'), 'by' => isset($fm['by']) ? cut($fm['by'], 20) : $by);
}
function fail_key_check(&$db, $key, $max, $mins) {   // 잠금: 같은 와이파이 전체가 아니라 그 사람(계정)만
  global $now; $f = isset($db['fails'][$key]) ? $db['fails'][$key] : array('n' => 0, 't' => 0);
  if ($f['n'] >= $max && $now - $f['t'] < $mins * 60) fail('여러 번 틀려서 ' . $mins . '분 동안 막혔습니다. 잠시 후 다시 해 주세요');
  return $f;
}
function fail_key_add(&$db, $key, $f, $mins) { global $now; $db['fails'][$key] = array('n' => ($now - $f['t'] < $mins * 60 ? $f['n'] : 0) + 1, 't' => $now); db_save($db); sleep(1); }
function new_session(&$db, $role, $uid) {
  global $now, $req;
  if (!empty($req['oldToken']) && isset($db['sessions'][(string)$req['oldToken']])) unset($db['sessions'][(string)$req['oldToken']]);   // 보기 모드 → 로그인으로 바꿈
  $t = new_id('t');
  $db['sessions'][$t] = array('role' => $role, 'uid' => $uid, 'exp' => $now + SESSION_HOURS * 3600, 'at' => date('Y-m-d H:i'), 'last' => date('Y-m-d H:i'),
    'ua' => cut(isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '', 160));
  return $t;
}
function me_of($db, $role, $uid) {
  global $PERMS, $ME;
  if ($role === 'admin') { $PERMS = perm_all(true); $ME = array('role' => 'admin', 'name' => '관리자'); }
  elseif ($role === 'guest') { $PERMS = perm_all(false); foreach ($PERMS['view'] as $k => $v) $PERMS['view'][$k] = true; $ME = array('role' => 'guest', 'name' => '보기 모드'); }
  elseif ($uid) { $PERMS = null; foreach ((isset($db['users']) ? $db['users'] : array()) as $u) if ($u['id'] === $uid && !empty($u['active'])) { $PERMS = clean_perms($u['perms']); $ME = array('role' => 'staff', 'name' => $u['name'], 'uid' => $u['id'], 'rank' => isset($u['rank']) ? $u['rank'] : ''); }
    if ($PERMS === null) return false; }
  else { if (!empty($db['users'])) return false; $PERMS = perm_default(); $ME = array('role' => 'staff', 'name' => '공용 직원'); }
  $ME['perms'] = $PERMS; return true;
}

/* ---------- 내역 정리 (이상한 값이 저장되지 않게) ---------- */
function clean_entry($e, $role, $keepOk = false) {
  if (!is_array($e)) fail('내역 형식이 올바르지 않습니다');
  $client = cut(isset($e['client']) ? $e['client'] : '', 60);
  if ($client === '') fail('이름이 비어 있습니다');
  if (!isset($e['items']) || !is_array($e['items'])) fail('품목 형식이 올바르지 않습니다');
  $items = array();
  foreach ($e['items'] as $it) {
    if (!is_array($it)) continue;
    $name = cut(isset($it['name']) ? $it['name'] : '', 60);
    if ($name === '') continue;
    $ld = isset($it['layDate']) ? cut($it['layDate'], 40) : '';
    $row = array('name' => $name, 'qty' => max(0, (int)(isset($it['qty']) ? $it['qty'] : 0)), 'layDate' => $ld === '' ? null : $ld, 'note' => cut(isset($it['note']) ? $it['note'] : '', 200));
    foreach (array('p34', 'p44') as $k) { $v = (int)(isset($it[$k]) ? $it[$k] : 0); if ($v > 0) $row[$k] = $v; }
    $items[] = $row;
  }
  if (!$items) fail('품목이 없습니다');
  $r = array('id' => (isset($e['id']) && preg_match('/^[a-z0-9]{4,40}$/i', (string)$e['id'])) ? (string)$e['id'] : new_id('e'), 'client' => $client, 'items' => $items);
  if (!empty($e['vehicle'])) $r['vehicle'] = cut($e['vehicle'], 20);
  $dt = function ($v) { $v = trim((string)$v); return preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/', $v) ? $v : ''; };   // 날짜 모양만 받음
  $r['at'] = (isset($e['at']) && $dt($e['at']) !== '') ? $dt($e['at']) : date('Y-m-d H:i');
  $r['by'] = isset($e['by']) ? cut($e['by'], 10) : $role;
  if ($keepOk) foreach (array('byName', 'editedByName', 'editedBy') as $k) if (isset($e[$k]) && $e[$k] !== '') $r[$k] = cut($e[$k], 20);
  if ($keepOk && isset($e['editedAt']) && $dt($e['editedAt']) !== '') $r['editedAt'] = $dt($e['editedAt']);   // 백업 복원(관리자) 때만 그대로 받음
  if ($keepOk && isset($e['chk']) && is_array($e['chk'])) { $c = clean_chk($e['chk'], $items, $role); if ($c) $r['chk'] = $c; }
  $r['ok'] = $keepOk && !empty($e['ok']);
  if ($r['ok']) { $r['okAt'] = (isset($e['okAt']) && $dt($e['okAt']) !== '') ? $dt($e['okAt']) : date('Y-m-d H:i'); $r['okBy'] = 'admin'; }
  return $r;
}
/* 출고 검수 결과 정리: 품목 순서대로 실제 수량 */
function clean_chk($c, $items, $role) {
  if (!is_array($c)) return null;
  $q = array(); $diff = false;
  foreach ($items as $i => $it) {
    $v = (isset($c['items']) && is_array($c['items']) && isset($c['items'][$i])) ? max(0, (int)$c['items'][$i]) : (int)$it['qty'];
    if ($v !== (int)$it['qty']) $diff = true;
    $q[] = $v;
  }
  $checks = array();
  foreach (array('lay', 'sort', 'pack', 'load') as $k) $checks[$k] = !empty($c['checks'][$k]);
  return array('done' => true, 'items' => $q, 'diff' => $diff, 'broken' => max(0, (int)(isset($c['broken']) ? $c['broken'] : 0)),
    'checks' => $checks, 'who' => cut(isset($c['who']) ? $c['who'] : '', 20), 'note' => cut(isset($c['note']) ? $c['note'] : '', 200),
    'at' => (isset($c['at']) && preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/', (string)$c['at'])) ? (string)$c['at'] : date('Y-m-d H:i'), 'by' => isset($c['by']) ? cut($c['by'], 10) : $role);
}
function clean_list($list, $role) {
  $out = array();
  if (is_array($list)) foreach ($list as $e) { if (is_array($e) && !empty($e['items'])) $out[] = clean_entry($e, $role, true); }
  return $out;
}
function clean_menu($menu) {
  if (!is_array($menu)) return null;
  $res = array();
  foreach (array('out', 'in') as $m) {
    if (!isset($menu[$m]) || !is_array($menu[$m])) continue;
    $list = array(); $seen = array();
    foreach ($menu[$m] as $it) {
      if (!is_array($it)) continue;
      $name = cut(isset($it['name']) ? $it['name'] : '', 40);
      if ($name === '' || isset($seen[$name])) continue;
      $seen[$name] = 1;
      $row = array('name' => $name);
      if (isset($it['eggs']) && $it['eggs'] !== '' && $it['eggs'] !== null) $row['eggs'] = max(0, min(100000, (int)$it['eggs']));   // 안 보내면 기본값(이름의 '30구' 등)을 씀
      if (isset($it['group'])) $row['group'] = cut($it['group'], 20);
      if (isset($it['stock']) && preg_match('/^((왕란|특란|대란)\((원란|포장)\)|P|-)?$/u', (string)$it['stock'])) $row['stock'] = (string)$it['stock'];   // 재고 칸: 원란/포장 6칸, P=제품(개), -=재고 안 셈
      $btns = array();
      if (isset($it['btns']) && is_array($it['btns'])) foreach ($it['btns'] as $b) { $b = (int)$b; if ($b > 0 && $b < 1000000 && count($btns) < 6) $btns[] = $b; }
      if ($btns) $row['btns'] = $btns;
      $list[] = $row;
      if (count($list) >= 80) break;
    }
    if ($list) $res[$m] = $list;
  }
  return $res ? $res : null;
}
function clean_adjust($list) {
  $out = array();
  if (is_array($list)) foreach ($list as $a) {
    if (!is_array($a)) continue;
    $g = cut(isset($a['group']) ? $a['group'] : '', 20); if ($g === '') continue;
    $out[] = array('id' => (isset($a['id']) && preg_match('/^[a-z0-9]{4,40}$/i', (string)$a['id'])) ? (string)$a['id'] : new_id('a'), 'group' => $g,
      'delta' => (int)(isset($a['delta']) ? $a['delta'] : 0), 'note' => cut(isset($a['note']) ? $a['note'] : '', 100), 'at' => (isset($a['at']) && preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/', (string)$a['at'])) ? (string)$a['at'] : date('Y-m-d H:i'));
  }
  return array_slice($out, -500);
}
function clean_settings($st) {
  if (!is_array($st)) return null;
  $safety = array();
  if (isset($st['safety']) && is_array($st['safety'])) foreach ($st['safety'] as $g => $v) { $g = cut($g, 20); $v = (int)$v; if ($g !== '' && $v > 0) $safety[$g] = min($v, 1000000); if (count($safety) >= 50) break; }
  $days = isset($st['fifoDays']) ? (int)$st['fifoDays'] : 3;
  return array('safety' => (object)$safety, 'fifoDays' => max(1, min(60, $days)));
}
function mode_of($req) {
  $m = isset($req['m']) ? $req['m'] : '';
  if ($m !== 'out' && $m !== 'in') fail('구분(출고/입고)이 올바르지 않습니다');
  return $m;
}

$db = db_load();

/* 만료된 로그인 정리 */
$now = time();
foreach ($db['sessions'] as $t => $s) if ($s['exp'] < $now) unset($db['sessions'][$t]);

$DAYS = isset($req['days']) ? max(0, min(400, (int)$req['days'])) : 0;

/* ---------- 화면 디자인 (글꼴·색·바로가기 링크) — 로그인 없이 읽기 ---------- */
function clean_design($d) {
  if (!is_array($d)) return null;
  $col = function ($v) { return (is_string($v) && preg_match('/^#[0-9a-fA-F]{6}$/', $v)) ? strtolower($v) : ''; };
  $o = array('font' => in_array(isset($d['font']) ? $d['font'] : '', array('pretendard', 'system', 'noto', 'nanum', 'gowun'), true) ? $d['font'] : 'pretendard',
    'size' => max(85, min(130, (int)(isset($d['size']) ? $d['size'] : 100))),
    'accent' => $col(isset($d['accent']) ? $d['accent'] : ''), 'header' => $col(isset($d['header']) ? $d['header'] : ''),
    'thBg' => $col(isset($d['thBg']) ? $d['thBg'] : ''), 'thFg' => $col(isset($d['thFg']) ? $d['thFg'] : ''), 'stripe' => !empty($d['stripe']),
    'title' => cut(isset($d['title']) ? $d['title'] : '', 30), 'links' => array());
  foreach ((isset($d['links']) && is_array($d['links'])) ? $d['links'] : array() as $l) {
    if (!is_array($l)) continue; $u = trim((string)(isset($l['url']) ? $l['url'] : ''));
    if (!preg_match('#^(https?://|tel:|mailto:|sms:)#i', $u)) continue;              // 안전한 주소만
    $o['links'][] = array('name' => cut(isset($l['name']) ? $l['name'] : '링크', 12), 'icon' => cut(isset($l['icon']) ? $l['icon'] : '🔗', 4), 'url' => substr($u, 0, 500));
    if (count($o['links']) >= 12) break;
  }
  return $o;
}
if ($action === 'design') send(array('ok' => true, 'design' => isset($db['design']) ? $db['design'] : null));

/* ---------- 회사 코드 → 이 기기는 계속 '보기 모드' ---------- */
if ($action === 'guest') {
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '-';
  $f = fail_key_check($db, 'g:' . $ip, 30, 5);
  if (!password_verify((string)(isset($req['code']) ? $req['code'] : ''), $db['viewcode'])) { fail_key_add($db, 'g:' . $ip, $f, 5); fail('회사 코드가 맞지 않습니다'); }
  unset($db['fails']['g:' . $ip]);
  $token = new_session($db, 'guest', null); db_save($db); me_of($db, 'guest', null);
  send(data_of($db, array('token' => $token, 'role' => 'guest')));
}
/* ---------- 직원·관리자 로그인 (이 기기는 90일 동안 유지) ---------- */
if ($action === 'login') {
  $role = isset($req['role']) ? $req['role'] : '';
  if ($role !== 'staff' && $role !== 'admin') fail('직원/관리자를 선택해 주세요');
  $pw = (string)(isset($req['pw']) ? $req['pw'] : ''); $uid = null; $okLogin = false; $users = isset($db['users']) ? $db['users'] : array();
  $name = cut(isset($req['name']) ? $req['name'] : '', 20);
  if ($role === 'staff' && $users && $name === '') fail('이름을 넣어 주세요');
  $key = $role === 'admin' ? 'a:admin' : ($users ? 'a:s:' . $name : 'a:staff');
  $f = fail_key_check($db, $key, MAX_FAILS, LOCK_MINUTES);
  if ($role === 'admin') $okLogin = password_verify($pw, $db['pw']['admin']);
  elseif ($users) { foreach ($users as $u) if (!empty($u['active']) && $u['name'] === $name && password_verify($pw, $u['pin'])) { $okLogin = true; $uid = $u['id']; break; } }
  else $okLogin = password_verify($pw, $db['pw']['staff']);
  if (!$okLogin) { fail_key_add($db, $key, $f, LOCK_MINUTES); fail($role === 'staff' && $users ? '이름 또는 비밀번호가 맞지 않습니다' : '비밀번호가 맞지 않습니다'); }
  unset($db['fails'][$key]);
  $token = new_session($db, $role, $uid); me_of($db, $role, $uid); logit($db, '로그인', $ME['name']); db_save($db);
  send(data_of($db, array('token' => $token, 'role' => $role, 'defaultPw' => !empty($db['pwDefault']), 'viewDefault' => !empty($db['viewDefault']))));
}

/* ---------- 여기부터는 로그인한 사람만 ---------- */
$token = isset($req['token']) ? (string)$req['token'] : '';
if ($token === '' || !isset($db['sessions'][$token])) fail('login');
$role = $db['sessions'][$token]['role'];
$suid = isset($db['sessions'][$token]['uid']) ? $db['sessions'][$token]['uid'] : null;
if (!me_of($db, $role, $suid)) {   // 공용 직원(직원 등록 후)·꺼진 직원 → 이 기기는 보기 모드로 (회사 코드 다시 안 넣음)
  $db['sessions'][$token]['role'] = 'guest'; $db['sessions'][$token]['uid'] = null; db_save($db); $role = 'guest'; $suid = null; me_of($db, 'guest', null);
}
if ($db['sessions'][$token]['exp'] - $now < (SESSION_HOURS - 1) * 3600) {   // 쓸 때마다 90일 연장 (한 시간에 한 번 기록)
  $db['sessions'][$token]['exp'] = $now + SESSION_HOURS * 3600; $db['sessions'][$token]['last'] = date('Y-m-d H:i'); db_save($db);
}
function need_admin($role) { if ($role !== 'admin') fail('관리자만 할 수 있습니다'); }

switch ($action) {
  case 'logout':   // 로그아웃 → 이 기기는 보기 모드로 (회사 코드 다시 안 넣음)
    if (!empty($req['toGuest']) && $role !== 'guest') { logit($db, '로그아웃', $ME['name']); $db['sessions'][$token]['role'] = 'guest'; $db['sessions'][$token]['uid'] = null; db_save($db); me_of($db, 'guest', null); send(array('ok' => true, 'me' => $ME, 'role' => 'guest')); }
    unset($db['sessions'][$token]); db_save($db);
    send(array('ok' => true));

  case 'staffnames':  // 로그인 창의 이름 목록 (회사 코드를 넣은 기기만)
    $n = array(); foreach ((isset($db['users']) ? $db['users'] : array()) as $u) if (!empty($u['active'])) $n[] = $u['name'];
    send(array('ok' => true, 'names' => $n));

  case 'devices':  // 로그인된 기기 목록 (관리자)
    need_admin($role);
    $list = array(); $un = array(); foreach ((isset($db['users']) ? $db['users'] : array()) as $u) $un[$u['id']] = $u['name'];
    foreach ($db['sessions'] as $t => $se) $list[] = array('key' => substr(sha1($t), 0, 12), 'role' => $se['role'], 'name' => $se['role'] === 'admin' ? '관리자' : ($se['role'] === 'guest' ? '보기 모드' : (!empty($se['uid']) ? (isset($un[$se['uid']]) ? $un[$se['uid']] : '(삭제된 직원)') : '공용 직원')),
      'ua' => isset($se['ua']) ? $se['ua'] : '', 'at' => isset($se['at']) ? $se['at'] : '', 'last' => isset($se['last']) ? $se['last'] : '', 'me' => $t === $token);
    usort($list, function ($a, $b) { return strcmp($b['last'], $a['last']); });
    send(array('ok' => true, 'devices' => $list));

  case 'devicekill': // 기기 원격 로그아웃 (관리자)
    need_admin($role);
    $k = isset($req['key']) ? (string)$req['key'] : '';
    foreach ($db['sessions'] as $t => $se) if (substr(sha1($t), 0, 12) === $k) { unset($db['sessions'][$t]); logit($db, '기기 로그아웃', isset($se['ua']) ? $se['ua'] : ''); }
    db_save($db);
    send(array('ok' => true));

  case 'log':      // 변경 기록 (관리자)
    need_admin($role);
    send(array('ok' => true, 'log' => array_reverse(array_slice(isset($db['log']) ? $db['log'] : array(), -400))));

  case 'backup':   // 전체 백업 (관리자): 직원 명단·산란 예측까지
    need_admin($role);
    send(array('ok' => true, 'data' => array('app' => 'egg-erp', 'version' => 5, 'date' => date('Y-m-d H:i'), 'outOrders' => $db['out'], 'inOrders' => $db['in'], 'vehicles' => $db['vehicles'],
      'menu' => isset($db['menu']) ? $db['menu'] : null, 'adjust' => isset($db['adjust']) ? $db['adjust'] : array(), 'settings' => isset($db['settings']) ? $db['settings'] : null,
      'users' => isset($db['users']) ? $db['users'] : array(), 'farm' => isset($db['farm']) ? $db['farm'] : null, 'ranks' => ranks_of($db))));

  case 'setviewcode': // 회사 코드 변경 (관리자) → 보기 모드 기기는 다시 코드 입력
    need_admin($role);
    $c = trim((string)(isset($req['code']) ? $req['code'] : ''));
    if (strlen($c) < 4 || strlen($c) > 20) fail('회사 코드는 4~20자리로 해 주세요');
    $db['viewcode'] = password_hash($c, PASSWORD_DEFAULT); $db['viewDefault'] = false;
    foreach ($db['sessions'] as $t => $se) if ($se['role'] === 'guest') unset($db['sessions'][$t]);
    logit($db, '회사 코드 변경'); db_save($db);
    send(array('ok' => true));

  case 'renameitem': // 품목 이름 바꾸기 → 예전 기록도 같이 (관리자)
    need_admin($role);
    $m = mode_of($req); $n = 0;
    foreach ((isset($req['pairs']) && is_array($req['pairs'])) ? $req['pairs'] : array() as $pr) {
      if (!is_array($pr) || count($pr) < 2) continue; $from = cut($pr[0], 60); $to = cut($pr[1], 60); if ($from === '' || $to === '' || $from === $to) continue;
      foreach ($db[$m] as $i => $e) foreach ($e['items'] as $k => $it) if ($it['name'] === $from) { $db[$m][$i]['items'][$k]['name'] = $to; $n++; }
      logit($db, '품목 이름 변경', "$from → $to");
    }
    changed($db);
    send(data_of($db, array('renamed' => $n)));

  case 'load':
    send(data_of($db, array('role' => $role)));

  case 'rev':      // 바뀐 게 있는지만 빠르게 확인 (전광판 5~10초 새로고침용)
    send(array('ok' => true, 'rev' => $db['rev']));

  case 'setsettings': // 안전재고·선입선출 기준 (관리자)
    need_admin($role);
    $db['settings'] = clean_settings(isset($req['settings']) ? $req['settings'] : null); logit($db, '안전재고·선입선출 설정'); changed($db);
    send(data_of($db));

  case 'add':      // 새 내역 저장 (등록 권한)
    $m = mode_of($req); need('save', '등록 권한이 없습니다'); if (!can_view($m)) fail('이 장부를 볼 권한이 없습니다');
    $e = clean_entry(isset($req['entry']) ? $req['entry'] : null, $role);
    $e['id'] = new_id('e'); $e['ok'] = false; $e['byName'] = $ME['name'];
    if (!empty($req['autoName'])) {   // 이름 없이 저장: 오늘 번호를 서버에서 매김 (폰마다 겹치지 않게)
      $pre = cut(isset($req['entry']['client']) ? $req['entry']['client'] : '거래처', 10); $mx = 0; $today = date('Y-m-d');
      foreach ($db[$m] as $x) if (substr($x['at'], 0, 10) === $today && preg_match('/^' . preg_quote($pre, '/') . ' (\d+)$/u', $x['client'], $mm)) $mx = max($mx, (int)$mm[1]);
      $e['client'] = $pre . ' ' . ($mx + 1);
    }
    $db[$m][] = $e; logit($db, ($m === 'out' ? '출고' : '입고') . ' 등록', $e['client'] . ' · ' . count($e['items']) . '품목'); changed($db);
    send(data_of($db, array('saved' => $e)));

  case 'update':   // 저장된 내역 수정 (수정 권한)
    $m = mode_of($req); need('edit', '수정 권한이 없습니다');
    $id = isset($req['id']) ? (string)$req['id'] : '';
    $e = clean_entry(isset($req['entry']) ? $req['entry'] : null, $role);
    $found = false;
    foreach ($db[$m] as $i => $old) {
      if ($old['id'] === $id) {
        $newAt = ($role === 'admin' && isset($req['at']) && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/', (string)$req['at'])) ? (string)$req['at'] : '';   // 관리자만 날짜 변경
        $e['id'] = $id; $e['at'] = $newAt !== '' ? $newAt : $old['at']; $e['by'] = $old['by']; $e['editedAt'] = date('Y-m-d H:i'); $e['editedBy'] = $role; $e['editedByName'] = $ME['name'];
        if (isset($old['byName']) && $old['byName'] !== '') $e['byName'] = $old['byName']; else unset($e['byName']);   // 작성자는 서버 기록만 (화면에서 보낸 값은 안 씀)
        // 직원이 고치면 다시 승인 대기, 관리자가 고치면 승인 상태 유지
        if ($role === 'admin' && !empty($old['ok'])) { $e['ok'] = true; $e['okAt'] = $old['okAt']; $e['okBy'] = $old['okBy']; } else { $e['ok'] = false; unset($e['okAt'], $e['okBy']); }
        // 검수 결과는 관리자(또는 검수 권한이 있는 사람)가 고칠 때만, 그리고 품목·수량·산란일·파레트가 그대로일 때만 유지
        $sig = function ($list) { return json_encode(array_map(function ($x) { return array($x['name'], (int)$x['qty'], isset($x['layDate']) ? $x['layDate'] : null, isset($x['p34']) ? (int)$x['p34'] : 0, isset($x['p44']) ? (int)$x['p44'] : 0); }, $list)); };
        if ($m === 'out' && !empty($old['chk']['done']) && ($role === 'admin' || can('inspect')) && $sig($old['items']) === $sig($e['items'])) $e['chk'] = $old['chk'];
        $db[$m][$i] = $e; $found = true; break;
      }
    }
    if (!$found) { $e['id'] = new_id('e'); $e['ok'] = false; unset($e['okAt'], $e['okBy']); $e['byName'] = $ME['name']; $db[$m][] = $e; }   // 그사이 지워졌으면 새로 추가
    logit($db, ($m === 'out' ? '출고' : '입고') . ' 수정', $e['client']); changed($db);
    send(data_of($db, array('saved' => $e)));

  case 'delete':   // 내역 1건 삭제 (삭제 권한)
    need('delete', '삭제 권한이 없습니다');
    $m = mode_of($req); $id = isset($req['id']) ? (string)$req['id'] : '';
    foreach ($db[$m] as $x) if ($x['id'] === $id) logit($db, ($m === 'out' ? '출고' : '입고') . ' 삭제', $x['client'] . (!empty($x['ok']) ? ' (승인됐던 내역)' : ''));
    $db[$m] = array_values(array_filter($db[$m], function ($x) use ($id) { return $x['id'] !== $id; }));
    changed($db);
    send(data_of($db));

  case 'clear':    // 전체 삭제 (삭제 권한)
    need('delete', '삭제 권한이 없습니다');
    $m = mode_of($req);
    $day = (isset($req['day']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $req['day'])) ? $req['day'] : date('Y-m-d');
    $before = count($db[$m]);   // 지난 기록·승인된 기록은 지키고, 그날 승인 전 것만 지움
    $db[$m] = array_values(array_filter($db[$m], function ($x) use ($day) { return !(substr($x['at'], 0, 10) === $day && empty($x['ok'])); }));
    $nRem = $before - count($db[$m]);
    logit($db, ($m === 'out' ? '출고' : '입고') . ' 일괄 삭제', "$day 승인 전 {$nRem}건"); changed($db);
    send(data_of($db, array('removed' => $nRem)));

  case 'vehicles': // 차량 목록 저장 (관리자만: 차량 등록·삭제)
    need_admin($role);
    $list = array();
    if (isset($req['list']) && is_array($req['list'])) foreach ($req['list'] as $v) { $v = cut($v, 20); if ($v !== '' && !in_array($v, $list, true)) $list[] = $v; }
    $db['vehicles'] = array_slice($list, 0, 100); logit($db, '차량 목록 변경', implode(', ', $db['vehicles'])); changed($db);
    send(data_of($db));

  case 'restore':  // 백업 복원 (관리자)
    need_admin($role);
    if (isset($req['out']) && is_array($req['out'])) $db['out'] = clean_list($req['out'], $role);
    if (isset($req['in']) && is_array($req['in'])) $db['in'] = clean_list($req['in'], $role);
    if (array_key_exists('menu', $req)) $db['menu'] = clean_menu($req['menu']);
    if (isset($req['users']) && is_array($req['users'])) { $us = array(); foreach ($req['users'] as $u) { if (!is_array($u) || empty($u['name']) || empty($u['pin']) || strpos((string)$u['pin'], '$2') !== 0) continue;
        $us[] = array('id' => (isset($u['id']) && preg_match('/^u[0-9a-f]{4,40}$/', $u['id'])) ? $u['id'] : new_id('u'), 'name' => cut($u['name'], 20), 'active' => !empty($u['active']), 'perms' => clean_perms(isset($u['perms']) ? $u['perms'] : null), 'pin' => (string)$u['pin'], 'created' => isset($u['created']) ? cut($u['created'], 20) : '', 'pinAt' => isset($u['pinAt']) ? cut($u['pinAt'], 20) : '', 'rank' => isset($u['rank']) ? cut($u['rank'], 20) : '', 'phone' => isset($u['phone']) ? cut($u['phone'], 20) : ''); }
      $db['users'] = $us; }
    if (isset($req['farm']) && is_array($req['farm'])) { $cf = clean_farm($req['farm'], $ME['name']); if ($cf) $db['farm'] = $cf; }
    if (isset($req['ranks']) && is_array($req['ranks'])) $db['ranks'] = clean_ranks($req['ranks']);
    logit($db, '백업 복원');
    if (isset($req['settings']) && is_array($req['settings'])) $db['settings'] = clean_settings($req['settings']);
    if (isset($req['adjust']) && is_array($req['adjust'])) $db['adjust'] = clean_adjust($req['adjust']);
    if (isset($req['vehicles']) && is_array($req['vehicles'])) { $vs = array(); foreach ($req['vehicles'] as $v) { $v = cut($v, 20); if ($v !== '' && !in_array($v, $vs, true)) $vs[] = $v; } $db['vehicles'] = $vs; }
    changed($db);
    send(data_of($db));

  case 'approve':  // 승인 / 승인 취소 (승인 권한)
    need('approve', '승인 권한이 없습니다');
    $m = mode_of($req); $id = isset($req['id']) ? (string)$req['id'] : ''; $ok = !empty($req['ok']);
    foreach ($db[$m] as $i => $x) if ($x['id'] === $id) {
      $db[$m][$i]['ok'] = $ok;
      if ($ok) { $db[$m][$i]['okAt'] = date('Y-m-d H:i'); $db[$m][$i]['okBy'] = $ME['name']; } else unset($db[$m][$i]['okAt'], $db[$m][$i]['okBy']);
      logit($db, $ok ? '승인' : '승인 취소', ($m === 'out' ? '출고 ' : '입고 ') . $x['client']);
    }
    changed($db);
    send(data_of($db));

  case 'inspect':  // 출고 검수 완료 (검수 권한) / 검수 취소 (관리자)
    if (empty($req['cancel'])) need('inspect', '검수 권한이 없습니다');
    $id = isset($req['id']) ? (string)$req['id'] : '';
    $found = false;
    foreach ($db['out'] as $i => $x) if ($x['id'] === $id) {
      $found = true;
      if (!empty($req['cancel'])) { need_admin($role); unset($db['out'][$i]['chk']); logit($db, '검수 취소', $x['client']); break; }
      $c = clean_chk(isset($req['chk']) ? $req['chk'] : null, $x['items'], $role);
      if (!$c) fail('검수 내용이 올바르지 않습니다');
      unset($c['at'], $c['by']); $c['at'] = date('Y-m-d H:i'); $c['by'] = $role; $c['byName'] = $ME['name'];
      $db['out'][$i]['chk'] = $c;
      // 승인된 뒤 검수에서 수량이 다르게 나오면 다시 승인 받도록
      if ($c['diff'] && !empty($x['ok'])) { $db['out'][$i]['ok'] = false; unset($db['out'][$i]['okAt'], $db['out'][$i]['okBy']); }
      logit($db, '검수', $x['client'] . ($c['diff'] ? ' (수량 차이)' : '') . ' · ' . $c['who']);
      break;
    }
    if (!$found) fail('출고 내역을 찾을 수 없습니다 (그사이 수정·삭제되었을 수 있어요)');
    changed($db);
    send(data_of($db));

  case 'approveall': // 대기 중인 것 모두 승인 (승인 권한)
    need('approve', '승인 권한이 없습니다');
    $nOk = 0; foreach (array('out', 'in') as $m) foreach ($db[$m] as $i => $x) if (empty($x['ok'])) { $db[$m][$i]['ok'] = true; $db[$m][$i]['okAt'] = date('Y-m-d H:i'); $db[$m][$i]['okBy'] = $ME['name']; $nOk++; }
    logit($db, '모두 승인', $nOk . '건'); changed($db);
    send(data_of($db));

  case 'setmenu':  // 품목 설정 저장 (관리자)
    need_admin($role);
    $db['menu'] = clean_menu(isset($req['menu']) ? $req['menu'] : null); logit($db, '품목 설정 변경'); changed($db);
    send(data_of($db));

  case 'adjust':   // 재고 조정 추가 (관리자)
    need_admin($role);
    if (!isset($db['adjust'])) $db['adjust'] = array();
    $a = clean_adjust(array(array('group' => isset($req['group']) ? $req['group'] : '', 'delta' => isset($req['delta']) ? $req['delta'] : 0, 'note' => isset($req['note']) ? $req['note'] : '')));
    if (!$a) fail('재고 묶음을 선택해 주세요');
    $db['adjust'][] = $a[0]; $db['adjust'] = array_slice($db['adjust'], -500); logit($db, '재고 맞추기', $a[0]['group'] . ' ' . $a[0]['delta'] . '알'); changed($db);
    send(data_of($db));

  case 'deladjust': // 재고 조정 삭제 (관리자)
    need_admin($role);
    $id = isset($req['id']) ? (string)$req['id'] : '';
    $db['adjust'] = array_values(array_filter(isset($db['adjust']) ? $db['adjust'] : array(), function ($x) use ($id) { return $x['id'] !== $id; }));
    changed($db);
    send(data_of($db));

  case 'users':    // 직원 목록 (관리자)
    need_admin($role);
    send(array('ok' => true, 'users' => users_public($db), 'keys' => perm_keys(), 'defaults' => perm_default()));

  case 'usersave': // 직원 추가·수정·삭제 + 권한 (관리자)
    need_admin($role);
    $old = array(); foreach ((isset($db['users']) ? $db['users'] : array()) as $u) $old[$u['id']] = $u;
    $new = array(); $names = array(); $kill = array();
    foreach ((isset($req['users']) && is_array($req['users'])) ? $req['users'] : array() as $u) {
      if (!is_array($u)) continue;
      $name = cut(isset($u['name']) ? $u['name'] : '', 20);
      if ($name === '') fail('이름이 빈 직원이 있습니다');
      if ($name === '관리자' || $name === '공용 직원') fail("'$name' 은 쓸 수 없는 이름입니다");
      if (isset($names[$name])) fail("같은 이름 '$name' 이 두 번 있습니다");
      $names[$name] = 1;
      $id = (isset($u['id']) && isset($old[$u['id']])) ? $u['id'] : new_id('u');
      $pin = isset($u['pin']) ? trim((string)$u['pin']) : '';
      if ($pin !== '' && (strlen($pin) < 4 || strlen($pin) > 20)) fail("'$name' 비밀번호는 4~20자리로 해 주세요");
      if ($pin === '' && !isset($old[$id])) fail("새 직원 '$name' 의 비밀번호를 넣어 주세요");
      $row = array('id' => $id, 'name' => $name, 'active' => !empty($u['active']), 'perms' => clean_perms(isset($u['perms']) ? $u['perms'] : null),
        'pin' => $pin !== '' ? password_hash($pin, PASSWORD_DEFAULT) : $old[$id]['pin'],
        'created' => isset($old[$id]['created']) ? $old[$id]['created'] : (isset($old[$id]) ? '' : date('Y-m-d H:i')),       // 처음 등록한 날
        'pinAt' => $pin !== '' ? date('Y-m-d H:i') : (isset($old[$id]['pinAt']) ? $old[$id]['pinAt'] : ''),                   // 비밀번호 정한 날
        'rank' => array_key_exists('rank', $u) ? cut($u['rank'], 20) : (isset($old[$id]['rank']) ? $old[$id]['rank'] : ''),      // 직급
        'phone' => array_key_exists('phone', $u) ? preg_replace('/[^0-9\-]/', '', cut($u['phone'], 20)) : (isset($old[$id]['phone']) ? $old[$id]['phone'] : ''));   // 연락처
      if ($pin !== '' || !$row['active']) $kill[$id] = 1;     // 비밀번호를 바꾸거나 막으면 그 사람은 다시 로그인
      $new[] = $row;
      if (count($new) >= 100) break;
    }
    foreach ($old as $id => $u) if (!isset($names[$u['name']])) { $still = false; foreach ($new as $r) if ($r['id'] === $id) $still = true; if (!$still) $kill[$id] = 1; }
    foreach ($db['sessions'] as $t => $se) if (!empty($se['uid']) && isset($kill[$se['uid']])) { $db['sessions'][$t]['role'] = 'guest'; $db['sessions'][$t]['uid'] = null; }   // 그 직원 기기는 보기 모드로
    if ($new && empty($db['users'])) foreach ($db['sessions'] as $t => $se) if ($se['role'] === 'staff' && empty($se['uid'])) $db['sessions'][$t]['role'] = 'guest';   // 공용 직원 로그인 끝 → 보기 모드
    $db['users'] = $new; logit($db, '직원·권한 저장', count($new) . '명'); db_save($db);
    send(array('ok' => true, 'users' => users_public($db)));

  case 'farmload': // 산란 예측 불러오기 (산란 예측 보기)
    if (!can_view('farm')) fail('산란 예측을 볼 권한이 없습니다');
    send(array('ok' => true, 'farm' => isset($db['farm']) ? $db['farm'] : null, 'canEdit' => can('farmedit')));

  case 'farmsave': // 산란 예측 저장 (산란 예측 수정)
    need('farmedit', '산란 예측 수정 권한이 없습니다');
    $cf = clean_farm(isset($req['farm']) ? $req['farm'] : null, $ME['name']);
    if (!$cf) fail('형식이 올바르지 않습니다');
    $cf['at'] = date('Y-m-d H:i'); $cf['by'] = $ME['name']; $db['farm'] = $cf;
    db_save($db);
    send(array('ok' => true, 'farm' => $db['farm']));

  case 'ranks':    // 직급 목록 (누구나 보기)
    send(array('ok' => true, 'ranks' => ranks_of($db)));

  case 'setranks': // 직급 목록 추가·이름 바꾸기·삭제 (관리자)
    need_admin($role);
    $new = clean_ranks(isset($req['ranks']) ? $req['ranks'] : array());
    $ren = (isset($req['rename']) && is_array($req['rename'])) ? $req['rename'] : array();   // {예전이름: 새이름}
    if (isset($db['users'])) foreach ($db['users'] as $i => $u) { $r = isset($u['rank']) ? $u['rank'] : '';
      if ($r !== '' && isset($ren[$r])) $db['users'][$i]['rank'] = cut($ren[$r], 20);
      elseif ($r !== '' && !in_array($r, $new, true)) $db['users'][$i]['rank'] = ''; }   // 지운 직급을 쓰던 직원은 '직급 없음'
    $db['ranks'] = $new; logit($db, '직급 목록 변경', implode(', ', $new)); db_save($db);
    send(array('ok' => true, 'ranks' => $new, 'users' => users_public($db)));

  case 'activity': // 활동 기록: 관리자는 모든 직원, 직원은 본인 것만
    if ($role === 'guest') fail('로그인한 직원만 볼 수 있어요');
    $ym = (isset($req['month']) && preg_match('/^\d{4}-\d{2}$/', $req['month'])) ? $req['month'] : date('Y-m');
    $rows = log_month($db, $ym);
    if ($role !== 'admin') { $myId = $ME['uid'] ?? ''; $myName = $ME['name'];
      $rows = array_values(array_filter($rows, function ($r) use ($myId, $myName) { return ($myId !== '' && isset($r['uid']) && $r['uid'] === $myId) || (empty($r['uid']) && $r['who'] === $myName); })); }
    elseif (!empty($req['uid'])) { $want = (string)$req['uid']; $wantName = '';
      foreach ((isset($db['users']) ? $db['users'] : array()) as $u) if ($u['id'] === $want) $wantName = $u['name'];
      if ($want === 'admin') $wantName = '관리자';
      $rows = array_values(array_filter($rows, function ($r) use ($want, $wantName) { return (isset($r['uid']) && $r['uid'] === $want) || (empty($r['uid']) && $r['who'] === $wantName); })); }
    $months = array(); $g = glob(DATA_DIR . '/log/*.php'); if ($g) foreach ($g as $x) $months[] = basename($x, '.php');
    if (!in_array(date('Y-m'), $months, true)) $months[] = date('Y-m'); rsort($months);
    send(array('ok' => true, 'today' => date('Y-m-d'), 'month' => $ym, 'months' => $months, 'rows' => array_slice($rows, 0, 2000), 'me' => $ME,
      'users' => $role === 'admin' ? users_public($db) : array(), 'ranks' => ranks_of($db)));

  case 'setdesign': // 화면 디자인 저장 (관리자)
    need_admin($role);
    $db['design'] = clean_design(isset($req['design']) ? $req['design'] : null); logit($db, '화면 디자인 변경'); db_save($db);
    send(array('ok' => true, 'design' => $db['design']));

  case 'setpw':    // 비밀번호 변경 (관리자)
    need_admin($role);
    $a = isset($req['staff']) ? trim((string)$req['staff']) : '';
    $b = isset($req['admin']) ? trim((string)$req['admin']) : '';
    if ($a === '' && $b === '') fail('바뀐 내용이 없습니다');
    if (($a !== '' && strlen($a) < 4) || ($b !== '' && strlen($b) < 4)) fail('비밀번호는 4자리 이상으로 해 주세요');
    $sameA = $a !== '' ? $a : null; $sameB = $b !== '' ? $b : null;
    if (($sameA !== null && $sameB !== null && $sameA === $sameB) ||
        ($sameA !== null && $sameB === null && password_verify($sameA, $db['pw']['admin'])) ||
        ($sameB !== null && $sameA === null && password_verify($sameB, $db['pw']['staff']))) fail('직원과 관리자 비밀번호는 서로 달라야 합니다');
    if ($a !== '') $db['pw']['staff'] = password_hash($a, PASSWORD_DEFAULT);
    if ($b !== '') $db['pw']['admin'] = password_hash($b, PASSWORD_DEFAULT);
    $db['pwDefault'] = false;
    // 바꾼 비밀번호를 쓰던 기기만 다시 로그인 (직원 개인 로그인·보기 모드는 그대로)
    foreach ($db['sessions'] as $t => $se) if ($t !== $token && (($b !== '' && $se['role'] === 'admin') || ($a !== '' && $se['role'] === 'staff' && empty($se['uid'])))) unset($db['sessions'][$t]);
    logit($db, '비밀번호 변경', ($b !== '' ? '관리자 ' : '') . ($a !== '' ? '공용 직원' : ''));
    db_save($db);
    send(array('ok' => true));
}
fail('알 수 없는 요청입니다');
