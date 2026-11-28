<?php
/* =========================================================
   차량·농장거래처 저장 창구 (car.html, partner.html 과 같은 폴더에 올리세요)
   ※ 입출고(egg_api.php)에 로그인한 상태로 들어오면 그 권한(직원/관리자)을 그대로 씁니다.
   ---------------------------------------------------------
   ① 아래 두 가지를 바꾸세요. 따옴표 ' ' 는 지우지 마세요.
      PASSWORD  = 관리자 비밀번호 (차량 정보 수정·삭제까지 모두 가능)
      STAFF_PIN = 직원 번호 (주행거리·사진 올리기만 가능, 예: '4477')
      보기는 비밀번호 없이 누구나 할 수 있습니다.
   ② 처음 열면 같은 폴더에 car_data 폴더가 자동으로 생깁니다.
      (자동으로 안 생기면 FTP에서 car_data 폴더와 그 안에 photos 폴더를 만들고 권한을 707로)
   PHP 7.0 이상에서 작동합니다.
   ========================================================= */
const PASSWORD  = '여기를-바꾸세요';
const STAFF_PIN = '직원번호-바꾸세요';
const MAX_MB   = 8;               // 사진 한 장 최대 크기(MB)

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
$dir   = __DIR__ . '/car_data';
$pdir  = $dir . '/photos';
$file  = $dir . '/cars.data.php';   // 주소로 열어도 내용이 보이지 않는 저장 파일
$old   = $dir . '/cars.json';       // 예전 버전 저장 파일 (있으면 자동으로 옮김)
const GUARD = "<?php http_response_code(404); exit; ?>\n";
$failFile = $dir . '/fails.data.php';      // 비밀번호를 여러 번 틀린 기록 (10번 틀리면 15분 잠김)

function out($a, $code = 200) { http_response_code($code); echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function readData($file, $old) {
  if (file_exists($file)) { $s = file_get_contents($file); $s = substr($s, strpos($s, "\n") + 1); $d = json_decode($s, true); return is_array($d) ? $d : null; }
  if (file_exists($old))  { $d = json_decode(file_get_contents($old), true); return is_array($d) ? $d : null; }
  return null;
}
function prepare($dir, $pdir) {
  if (!is_dir($pdir)) @mkdir($pdir, 0755, true);
  // 예전 버전이 만든 .htaccess 는 일부 호스팅에서 500 오류를 내므로 지웁니다
  foreach ([$dir.'/.htaccess', $pdir.'/.htaccess'] as $h) if (file_exists($h) && strpos((string)@file_get_contents($h), 'Deny from all') !== false) @unlink($h);
  // 폴더 목록이 보이지 않게 빈 첫 화면 파일을 둡니다
  foreach ([$dir, $pdir] as $d) if (is_dir($d) && !file_exists($d.'/index.html')) @file_put_contents($d.'/index.html', '');
  return is_dir($pdir) && is_writable($dir) && is_writable($pdir);
}

$a = $_GET['a'] ?? $_POST['a'] ?? '';
/* 어떤 장부인지: 차량(기본) 또는 농장거래처 */
$store = (($_GET['s'] ?? '') === 'partner') ? 'partner' : 'car';
if ($store === 'partner') { $file = $dir . '/partners.data.php'; $old = $dir . '/__none__'; }
$listKey = $store === 'partner' ? 'farms' : 'cars';
if ($a === 'ping') out(['ok'=>true, 'ready'=>PASSWORD !== '여기를-바꾸세요', 'writable'=>prepare($dir, $pdir), 'php'=>PHP_VERSION]);

if (!prepare($dir, $pdir)) out(['ok'=>false,'error'=>'car_data 폴더에 저장할 수 없습니다. FTP에서 car_data 폴더와 그 안에 photos 폴더를 만들고 권한을 707로 바꿔 주세요.'], 500);
if (PASSWORD === '여기를-바꾸세요') out(['ok'=>false,'error'=>'car_api.php 안의 비밀번호(PASSWORD)를 먼저 바꿔 주세요.'], 403);

/* ---- 입출고(egg_api.php) 로그인 상태 읽기 ---- */
$edb = null; $eggSe = null; $eggOn = is_file(__DIR__ . '/egg_data/db.php');
if ($eggOn) { $es = (string)@file_get_contents(__DIR__ . '/egg_data/db.php'); $es = substr($es, strpos($es, "\n") + 1); $edb = json_decode($es, true); }
$eggTok = $_SERVER['HTTP_X_EGG_TOKEN'] ?? '';
if (is_array($edb) && is_string($eggTok) && preg_match('/^t[0-9a-f]{8,64}$/', $eggTok) && isset($edb['sessions'][$eggTok]) && ($edb['sessions'][$eggTok]['exp'] ?? 0) > time()) $eggSe = $edb['sessions'][$eggTok];
/* ---- 보기: 회사 코드를 넣은 기기(입출고 보기 모드 이상)만. 입출고가 아직 없으면 누구나 ---- */
if ($a === 'load') { if ($eggOn && !$eggSe) out(['ok'=>false,'error'=>'회사 코드를 먼저 넣어 주세요 (입출고 화면에서)','auth'=>false], 401); out(['ok'=>true, 'data'=>readData($file, $old)]); }

/* ---- 그 밖의 일: 직원 번호 또는 관리자 비밀번호 ---- */
function fails($f) { if (!file_exists($f)) return []; $s = file_get_contents($f); $d = json_decode(substr($s, strpos($s, "\n") + 1), true); return is_array($d) ? $d : []; }
$ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
$fl = fails($failFile); $now = time();
foreach ($fl as $k => $v) if (($v['t'] ?? 0) < $now - 900) unset($fl[$k]);
if (($fl[$ip]['n'] ?? 0) >= 10) out(['ok'=>false,'error'=>'비밀번호를 여러 번 틀려서 15분 동안 잠겼습니다. 잠시 후 다시 해 주세요.','auth'=>false], 429);
$pass = $_SERVER['HTTP_X_CAR_PASS'] ?? ($_POST['pass'] ?? '');
if (is_array($edb) && !empty($edb['users'])) $pass = '';   // 직원을 등록한 뒤에는 예전 차량 번호는 쓰지 않음 (관리자가 정한 권한만)
$role = null;
if (is_string($pass) && $pass !== '') {
  if (hash_equals(PASSWORD, $pass)) $role = 'admin';
  elseif (STAFF_PIN !== '직원번호-바꾸세요' && hash_equals(STAFF_PIN, $pass)) $role = 'staff';
}
/* 입출고(egg_api.php)에 로그인한 상태면: 관리자가 정한 그 직원의 권한대로 */
$eggViewer = false;
if (!$role && $eggSe) {
  $se = $eggSe;
  if (($se['role'] ?? '') === 'admin') $role = 'admin';
  elseif (($se['role'] ?? '') === 'staff') {
    $perm = null;
    if (!empty($se['uid'])) { foreach (($edb['users'] ?? []) as $u) if (($u['id'] ?? '') === $se['uid'] && !empty($u['active'])) $perm = $u['perms'] ?? []; }
    elseif (empty($edb['users'])) $perm = ['act' => ['carlog' => true, 'partnernews' => true]];   // 직원 등록 전 공용 직원
    if ($perm !== null) {
      $edit = $store === 'partner' ? 'partneredit' : 'caredit'; $log = $store === 'partner' ? 'partnernews' : 'carlog';
      if (!empty($perm['act'][$edit])) $role = 'admin'; elseif (!empty($perm['act'][$log])) $role = 'staff';
    }
  }
  if (!$role) $eggViewer = true;      // 보기 모드 또는 기록 권한 없음 → 보기만
}
if (!$role && $eggViewer) { if ($a === 'whoami') out(['ok'=>true, 'role'=>'viewer']); out(['ok'=>false,'error'=>'권한이 없습니다. 관리자에게 요청해 주세요.','forbidden'=>true], 403); }
if (!$role) {
  $fl[$ip] = ['n'=>($fl[$ip]['n'] ?? 0) + 1, 't'=>$now]; @file_put_contents($failFile, GUARD . json_encode($fl));
  usleep(400000); out(['ok'=>false,'error'=>'비밀번호가 맞지 않습니다.','auth'=>false], 401);
}
if (isset($fl[$ip])) { unset($fl[$ip]); @file_put_contents($failFile, GUARD . json_encode($fl)); }
function needAdmin($role) { if ($role !== 'admin') out(['ok'=>false,'error'=>'관리자만 할 수 있습니다.','auth'=>false,'forbidden'=>true], 403); }

if ($a === 'whoami') out(['ok'=>true, 'role'=>$role]);

/* 직원: 주행거리·사진 기록 한 건 추가 (다른 내용은 건드리지 않음) */
if ($a === 'addlog') {
  $in = json_decode(file_get_contents('php://input'), true);
  $cid = (string)($in['car'] ?? ($in['id'] ?? '')); $l = $in['log'] ?? null;
  if (!$cid || !is_array($l)) out(['ok'=>false,'error'=>'기록 형식이 올바르지 않습니다.'], 400);
  $d = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($l['d'] ?? '')) ? $l['d'] : date('Y-m-d');
  $km = (isset($l['km']) && $l['km'] !== '' && is_numeric($l['km'])) ? max(0, (int)$l['km']) : '';
  $memo = (string)($l['memo'] ?? ''); $memo = function_exists('mb_substr') ? mb_substr($memo, 0, 300) : substr($memo, 0, 900);
  $photos = [];
  foreach ((array)($l['photos'] ?? []) as $u) if (is_string($u) && preg_match('#^car_data/photos/[0-9_a-f]+\.(jpg|png|webp)$#', $u)) $photos[] = $u;
  $fp = fopen($file, 'c+'); if (!$fp) out(['ok'=>false,'error'=>'저장 파일을 열 수 없습니다.'], 500);
  flock($fp, LOCK_EX);
  $cur = readData($file, $old);
  if (!$cur || !is_array($cur[$listKey] ?? null)) { flock($fp, LOCK_UN); fclose($fp); out(['ok'=>false,'error'=>'아직 등록된 내용이 없습니다.'], 400); }
  $found = false;
  foreach ($cur[$listKey] as &$c) if (($c['id'] ?? '') === $cid) {
    $found = true;
    $c['logs'] = is_array($c['logs'] ?? null) ? $c['logs'] : [];
    $c['logs'][] = ['id'=>'s'.bin2hex(random_bytes(5)), 'd'=>$d, 'km'=>$km, 'memo'=>$memo, 'photos'=>$photos, 'by'=>'직원'];
    if ($store === 'car' && $km !== '' && $km >= (int)($c['km'] ?? 0)) { $c['km'] = $km; $c['kmDate'] = $d; }
  }
  unset($c);
  if (!$found) { flock($fp, LOCK_UN); fclose($fp); out(['ok'=>false,'error'=>'찾지 못했습니다. 새로고침해 주세요.'], 404); }
  $cur['rev'] = (int)($cur['rev'] ?? 0) + 1; $cur['updated'] = date('c');
  $flags = JSON_UNESCAPED_UNICODE | (defined('JSON_INVALID_UTF8_SUBSTITUTE') ? JSON_INVALID_UTF8_SUBSTITUTE : 0);
  $json = json_encode($cur, $flags);
  if ($json === false) { flock($fp, LOCK_UN); fclose($fp); out(['ok'=>false,'error'=>'저장할 내용을 변환하지 못했습니다.'], 500); }
  ftruncate($fp, 0); rewind($fp); $ok = fwrite($fp, GUARD . $json); fflush($fp); flock($fp, LOCK_UN); fclose($fp);
  if ($ok === false) out(['ok'=>false,'error'=>'저장 중 오류가 났습니다.'], 500);
  out(['ok'=>true, 'data'=>$cur]);
}

if ($a === 'save') {
  needAdmin($role);
  $raw = file_get_contents('php://input');
  if (strlen($raw) > 5*1024*1024) out(['ok'=>false,'error'=>'저장할 내용이 너무 큽니다.'], 413);
  $d = json_decode($raw, true);
  if (!is_array($d) || !isset($d[$listKey]) || !is_array($d[$listKey])) out(['ok'=>false,'error'=>'저장 형식이 올바르지 않습니다.'], 400);

  $fp = fopen($file, 'c+'); if (!$fp) out(['ok'=>false,'error'=>'저장 파일을 열 수 없습니다. car_data 폴더 권한을 707로 바꿔 주세요.'], 500);
  flock($fp, LOCK_EX);
  $cur = readData($file, $old);
  $curRev = (int)($cur['rev'] ?? 0);
  $base = (int)($_SERVER['HTTP_X_BASE_REV'] ?? -1);
  if ($cur !== null && $base !== $curRev) {        // 다른 기기에서 먼저 바뀐 경우: 최신 내용을 돌려줌
    flock($fp, LOCK_UN); fclose($fp);
    out(['ok'=>false,'conflict'=>true,'data'=>$cur,'error'=>'다른 기기에서 먼저 저장했습니다.'], 409);
  }
  $d['rev'] = $curRev + 1;
  $flags = JSON_UNESCAPED_UNICODE | (defined('JSON_INVALID_UTF8_SUBSTITUTE') ? JSON_INVALID_UTF8_SUBSTITUTE : 0);
  $json = json_encode($d, $flags);
  if ($json === false) { flock($fp, LOCK_UN); fclose($fp); out(['ok'=>false,'error'=>'저장할 내용을 변환하지 못했습니다.'], 500); }
  if ($cur !== null) @file_put_contents($dir.'/'.($store === 'partner' ? 'partners' : 'cars').'_backup.data.php', GUARD . json_encode($cur, $flags));   // 바로 전 내용 1개 보관
  ftruncate($fp, 0); rewind($fp);
  $ok = fwrite($fp, GUARD . $json);
  fflush($fp); flock($fp, LOCK_UN); fclose($fp);
  if ($ok === false) out(['ok'=>false,'error'=>'저장 중 오류가 났습니다. 호스팅 용량이 가득 찼는지 확인해 주세요.'], 500);
  if (file_exists($old)) @unlink($old);           // 예전 파일(주소로 열리던 파일)은 지움
  out(['ok'=>true, 'rev'=>$d['rev']]);
}

if ($a === 'upload') {
  $f = $_FILES['photo'] ?? null;
  if (!$f || $f['error'] !== UPLOAD_ERR_OK) {
    $why = ($f && in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE])) ? '사진이 호스팅 허용 크기보다 큽니다.' : '사진을 받지 못했습니다.';
    out(['ok'=>false,'error'=>$why], 400);
  }
  if ($f['size'] > MAX_MB*1024*1024) out(['ok'=>false,'error'=>'사진이 너무 큽니다 ('.MAX_MB.'MB 이하).'], 413);
  $info = @getimagesize($f['tmp_name']);
  $types = [IMAGETYPE_JPEG=>'jpg', IMAGETYPE_PNG=>'png'];
  if (defined('IMAGETYPE_WEBP')) $types[IMAGETYPE_WEBP] = 'webp';
  $ext = $types[$info[2] ?? 0] ?? null;
  if (!$ext) out(['ok'=>false,'error'=>'사진 파일(jpg·png·webp)만 올릴 수 있습니다.'], 415);
  $name = date('Ymd_His') . '_' . bin2hex(random_bytes(6)) . '.' . $ext;
  if (!move_uploaded_file($f['tmp_name'], $pdir.'/'.$name)) out(['ok'=>false,'error'=>'사진을 저장하지 못했습니다. car_data/photos 폴더 권한을 707로 바꿔 주세요.'], 500);
  @chmod($pdir.'/'.$name, 0644);
  out(['ok'=>true,'url'=>'car_data/photos/'.$name]);
}

if ($a === 'delphoto') {
  needAdmin($role);
  $n = basename((string)($_POST['name'] ?? ''));
  if (!preg_match('/^[0-9_a-f]+\.(jpg|png|webp)$/', $n)) out(['ok'=>false,'error'=>'잘못된 사진 이름입니다.'], 400);
  @unlink($pdir.'/'.$n);
  out(['ok'=>true]);
}

out(['ok'=>false,'error'=>'알 수 없는 요청입니다.'], 400);
