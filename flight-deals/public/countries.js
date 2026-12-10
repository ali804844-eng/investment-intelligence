/* Shared by the browser (window.COUNTRIES) and the Node server (require).
   cities: [IATA city code, Arabic name]. base: typical round-trip fare in OMR,
   used ONLY to draw illustrative numbers in demo mode, never shown as real. */
(function (root) {
  var COUNTRIES = [
    { code: 'GB', ar: 'المملكة المتحدة', cities: [['LON', 'لندن']], base: 230 },
    { code: 'IE', ar: 'أيرلندا', cities: [['DUB', 'دبلن']], base: 260 },
    { code: 'FR', ar: 'فرنسا', cities: [['PAR', 'باريس']], base: 220 },
    { code: 'DE', ar: 'ألمانيا', cities: [['FRA', 'فرانكفورت'], ['MUC', 'ميونخ'], ['BER', 'برلين']], base: 210 },
    { code: 'NL', ar: 'هولندا', cities: [['AMS', 'أمستردام']], base: 225 },
    { code: 'BE', ar: 'بلجيكا', cities: [['BRU', 'بروكسل']], base: 230 },
    { code: 'LU', ar: 'لوكسمبورغ', cities: [['LUX', 'لوكسمبورغ']], base: 280 },
    { code: 'CH', ar: 'سويسرا', cities: [['ZRH', 'زيورخ'], ['GVA', 'جنيف']], base: 240 },
    { code: 'AT', ar: 'النمسا', cities: [['VIE', 'فيينا']], base: 200 },
    { code: 'IT', ar: 'إيطاليا', cities: [['ROM', 'روما'], ['MIL', 'ميلانو']], base: 190 },
    { code: 'ES', ar: 'إسبانيا', cities: [['MAD', 'مدريد'], ['BCN', 'برشلونة']], base: 215 },
    { code: 'PT', ar: 'البرتغال', cities: [['LIS', 'لشبونة']], base: 250 },
    { code: 'GR', ar: 'اليونان', cities: [['ATH', 'أثينا']], base: 170 },
    { code: 'CY', ar: 'قبرص', cities: [['LCA', 'لارنكا']], base: 150 },
    { code: 'MT', ar: 'مالطا', cities: [['MLA', 'فاليتا']], base: 230 },
    { code: 'DK', ar: 'الدنمارك', cities: [['CPH', 'كوبنهاغن']], base: 240 },
    { code: 'SE', ar: 'السويد', cities: [['STO', 'ستوكهولم']], base: 245 },
    { code: 'NO', ar: 'النرويج', cities: [['OSL', 'أوسلو']], base: 255 },
    { code: 'FI', ar: 'فنلندا', cities: [['HEL', 'هلسنكي']], base: 260 },
    { code: 'IS', ar: 'آيسلندا', cities: [['REK', 'ريكيافيك']], base: 360 },
    { code: 'PL', ar: 'بولندا', cities: [['WAW', 'وارسو'], ['KRK', 'كراكوف']], base: 190 },
    { code: 'CZ', ar: 'التشيك', cities: [['PRG', 'براغ']], base: 200 },
    { code: 'SK', ar: 'سلوفاكيا', cities: [['BTS', 'براتيسلافا']], base: 230 },
    { code: 'HU', ar: 'المجر', cities: [['BUD', 'بودابست']], base: 185 },
    { code: 'SI', ar: 'سلوفينيا', cities: [['LJU', 'ليوبليانا']], base: 260 },
    { code: 'HR', ar: 'كرواتيا', cities: [['ZAG', 'زغرب'], ['DBV', 'دوبروفنيك']], base: 240 },
    { code: 'BA', ar: 'البوسنة والهرسك', cities: [['SJJ', 'سراييفو']], base: 190 },
    { code: 'RS', ar: 'صربيا', cities: [['BEG', 'بلغراد']], base: 200 },
    { code: 'ME', ar: 'الجبل الأسود', cities: [['TGD', 'بودغوريتسا']], base: 250 },
    { code: 'AL', ar: 'ألبانيا', cities: [['TIA', 'تيرانا']], base: 210 },
    { code: 'MK', ar: 'مقدونيا الشمالية', cities: [['SKP', 'سكوبيه']], base: 230 },
    { code: 'BG', ar: 'بلغاريا', cities: [['SOF', 'صوفيا']], base: 180 },
    { code: 'RO', ar: 'رومانيا', cities: [['BUH', 'بوخارست']], base: 185 },
    { code: 'MD', ar: 'مولدوفا', cities: [['KIV', 'كيشيناو']], base: 230 },
    { code: 'LT', ar: 'ليتوانيا', cities: [['VNO', 'فيلنيوس']], base: 230 },
    { code: 'LV', ar: 'لاتفيا', cities: [['RIX', 'ريغا']], base: 240 },
    { code: 'EE', ar: 'إستونيا', cities: [['TLL', 'تالين']], base: 250 },
    { code: 'TR', ar: 'تركيا', cities: [['IST', 'إسطنبول']], base: 140 },
    { code: 'GE', ar: 'جورجيا', cities: [['TBS', 'تبليسي']], base: 125 }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = COUNTRIES;
  else root.COUNTRIES = COUNTRIES;
})(this);
