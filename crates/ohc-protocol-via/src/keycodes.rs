//! Standard QMK / VIA 16-bit keycode lookup table.

const KEYCODE_TABLE: &[(&str, u16)] = &[
    ("KC_NO", 0x0000),
    ("KC_TRNS", 0x0001),
    ("KC_A", 0x0004),
    ("KC_B", 0x0005),
    ("KC_C", 0x0006),
    ("KC_D", 0x0007),
    ("KC_E", 0x0008),
    ("KC_F", 0x0009),
    ("KC_G", 0x000A),
    ("KC_H", 0x000B),
    ("KC_I", 0x000C),
    ("KC_J", 0x000D),
    ("KC_K", 0x000E),
    ("KC_L", 0x000F),
    ("KC_M", 0x0010),
    ("KC_N", 0x0011),
    ("KC_O", 0x0012),
    ("KC_P", 0x0013),
    ("KC_Q", 0x0014),
    ("KC_R", 0x0015),
    ("KC_S", 0x0016),
    ("KC_T", 0x0017),
    ("KC_U", 0x0018),
    ("KC_V", 0x0019),
    ("KC_W", 0x001A),
    ("KC_X", 0x001B),
    ("KC_Y", 0x001C),
    ("KC_Z", 0x001D),
    ("KC_1", 0x001E),
    ("KC_2", 0x001F),
    ("KC_3", 0x0020),
    ("KC_4", 0x0021),
    ("KC_5", 0x0022),
    ("KC_6", 0x0023),
    ("KC_7", 0x0024),
    ("KC_8", 0x0025),
    ("KC_9", 0x0026),
    ("KC_0", 0x0027),
    ("KC_ENT", 0x0028),
    ("KC_ESC", 0x0029),
    ("KC_BSPC", 0x002A),
    ("KC_TAB", 0x002B),
    ("KC_SPC", 0x002C),
    ("KC_MINS", 0x002D),
    ("KC_EQL", 0x002E),
    ("KC_LBRC", 0x002F),
    ("KC_RBRC", 0x0030),
    ("KC_BSLS", 0x0031),
    ("KC_SCLN", 0x0033),
    ("KC_QUOT", 0x0034),
    ("KC_GRV", 0x0035),
    ("KC_COMM", 0x0036),
    ("KC_DOT", 0x0037),
    ("KC_SLSH", 0x0038),
    ("KC_CAPS", 0x0039),
    ("KC_F1", 0x003A),
    ("KC_F2", 0x003B),
    ("KC_F3", 0x003C),
    ("KC_F4", 0x003D),
    ("KC_F5", 0x003E),
    ("KC_F6", 0x003F),
    ("KC_F7", 0x0040),
    ("KC_F8", 0x0041),
    ("KC_F9", 0x0042),
    ("KC_F10", 0x0043),
    ("KC_F11", 0x0044),
    ("KC_F12", 0x0045),
    ("KC_HOME", 0x004A),
    ("KC_PGUP", 0x004B),
    ("KC_DEL", 0x004C),
    ("KC_END", 0x004D),
    ("KC_PGDN", 0x004E),
    ("KC_RGHT", 0x004F),
    ("KC_LEFT", 0x0050),
    ("KC_DOWN", 0x0051),
    ("KC_UP", 0x0052),
    ("KC_MUTE", 0x00A8),
    ("KC_VOLU", 0x00A9),
    ("KC_VOLD", 0x00AA),
    ("KC_MNXT", 0x00AB),
    ("KC_MPRV", 0x00AC),
    ("KC_MPLY", 0x00AE),
    ("KC_LCTL", 0x00E0),
    ("KC_LSFT", 0x00E1),
    ("KC_LALT", 0x00E2),
    ("KC_LGUI", 0x00E3),
    ("KC_RCTL", 0x00E4),
    ("KC_RSFT", 0x00E5),
    ("KC_RALT", 0x00E6),
    ("KC_RGUI", 0x00E7),
    ("MO(1)", 0x5221),
    ("MO(2)", 0x5222),
    ("MO(3)", 0x5223),
    ("TG(1)", 0x5261),
    ("MACRO(0)", 0x7700),
    ("MACRO(1)", 0x7701),
    ("MACRO(2)", 0x7702),
];

pub fn name_to_keycode(name: &str) -> Option<u16> {
    if let Some((_, code)) = KEYCODE_TABLE.iter().find(|(n, _)| *n == name) {
        return Some(*code);
    }
    if let Some(hex) = name.strip_prefix("0x").or_else(|| name.strip_prefix("0X")) {
        return u16::from_str_radix(hex, 16).ok();
    }
    None
}

pub fn keycode_to_name(code: u16) -> String {
    if let Some((name, _)) = KEYCODE_TABLE.iter().find(|(_, c)| *c == code) {
        return (*name).to_string();
    }
    format!("0x{code:04X}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrips_known_and_hex_keycodes() {
        assert_eq!(name_to_keycode("KC_ESC"), Some(0x0029));
        assert_eq!(keycode_to_name(0x0029), "KC_ESC");
        assert_eq!(name_to_keycode("0x1234"), Some(0x1234));
        assert_eq!(keycode_to_name(0x1234), "0x1234");
    }
}
