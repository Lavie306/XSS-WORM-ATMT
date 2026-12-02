<?php
/**
 * Edit profile form — bản sao view gốc của Elgg 3.3.3, chỉ thêm
 * maxlength="250" cho trường Brief Description.
 *
 * Lý do: bài thực hành XSS worm giả định Brief Description bị giới hạn
 * 250 ký tự (tiền đề của bài giảng), nên form baseline cần thể hiện đúng
 * giới hạn đó. Đây chỉ là ràng buộc phía trình duyệt; action phía server
 * vẫn xử lý dữ liệu như Elgg gốc.
 *
 * @tip Use 'profile:fields','profile' hook to modify profile fields configuration.
 * Profile fields are configuration as an array of $shortname => $input_type pairs,
 * where $shortname is the metadata name used to store the value, and the $input_type is
 * an input view used to render the field input element.
 *
 * @uses vars['entity']
 */
$entity = elgg_extract('entity', $vars);
/* @var ElggUser $entity */

echo elgg_view_field([
	'#type' => 'text',
	'name' => 'name',
	'value' => $entity->name,
	'#label' => elgg_echo('user:name:label'),
	'maxlength' => 50, // hard coded in /actions/profile/edit
]);

$sticky_values = elgg_get_sticky_values('profile:edit');

$profile_fields = elgg_get_config('profile_fields');
if (is_array($profile_fields) && count($profile_fields) > 0) {
	foreach ($profile_fields as $shortname => $valtype) {
		$annotations = $entity->getAnnotations([
			'annotation_names' => "profile:$shortname",
			'limit' => false,
		]);
		$access_id = ACCESS_DEFAULT;
		if ($annotations) {
			$value = '';
			foreach ($annotations as $annotation) {
				if (!empty($value)) {
					$value .= ', ';
				}
				$value .= $annotation->value;
				$access_id = $annotation->access_id;
			}
		} else {
			$value = '';
		}

		// sticky form values take precedence over saved ones
		if (isset($sticky_values[$shortname])) {
			$value = $sticky_values[$shortname];
		}
		if (isset($sticky_values['accesslevel'][$shortname])) {
			$access_id = $sticky_values['accesslevel'][$shortname];
		}

		$id = "profile-$shortname";
		$input_vars = [
			'name' => $shortname,
			'value' => $value,
			'id' => $id,
		];

		// Giới hạn 250 ký tự của Brief Description theo đề bài thực hành.
		if ($shortname === 'briefdescription') {
			$input_vars['maxlength'] = 250;
		}

		$input = elgg_view("input/$valtype", $input_vars);
		$access_input = elgg_view('input/access', [
			'name' => "accesslevel[$shortname]",
			'value' => $access_id,
		]);

		echo elgg_view('elements/forms/field', [
			'input' => elgg_format_element('div', [
					'class' => 'elgg-field-input',
				], $input . $access_input),
			'label' => elgg_view('elements/forms/label', [
				'label' => elgg_echo("profile:$shortname"),
				'id' => $id,
			])
		]);
	}
}

elgg_clear_sticky_form('profile:edit');

echo elgg_view('input/hidden', ['name' => 'guid', 'value' => $entity->guid]);

$footer = elgg_view_field([
	'#type' => 'submit',
	'value' => elgg_echo('save'),
	'#class' => 'elgg-foot',
]);
elgg_set_form_footer($footer);
