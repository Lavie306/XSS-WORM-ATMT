<?php
/**
 * Offline comparison of the Elgg text and dropdown output views installed in
 * the selected image. Run with --network none; this script has no database use.
 */

const VIEW_ROOT = '/var/www/elgg/vendor/elgg/elgg/views/default/output/';
const SAFE_CASES = [
    'plain' => 'Phase 8: văn bản thông thường.',
    'special' => 'Phase 8: 2 < 3 & "double" \'single\' – tiếng Việt.',
    'markup' => '<strong id="phase8-markup">Nội dung mẫu</strong>',
];

/**
 * Minimal helper required by the inherited text view.
 *
 * @param string $key View variable name.
 * @param array $vars View variables.
 * @param mixed $default Fallback value.
 * @return mixed Selected value.
 */
function elgg_extract($key, $vars, $default = null) {
    return $vars[$key] ?? $default;
}

/**
 * Render an installed Elgg output view with one safe test value.
 *
 * @param string $view View filename without extension.
 * @param string $value Safe sample value.
 * @return string HTML produced by the view.
 */
function render_view($view, $value) {
    $vars = ['value' => $value];
    ob_start();
    include VIEW_ROOT . $view . '.php';
    return ob_get_clean();
}

/**
 * Return one comparison row for a fixed safe case.
 *
 * @param string $label Case name.
 * @param string $value Case input.
 * @return array Comparison row.
 */
function compare_case($label, $value) {
    return [
        'case' => $label,
        'input' => $value,
        'text_html' => render_view('text', $value),
        'dropdown_html' => render_view('dropdown', $value),
    ];
}

$rows = array_map('compare_case', array_keys(SAFE_CASES), array_values(SAFE_CASES));
echo json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR), PHP_EOL;
