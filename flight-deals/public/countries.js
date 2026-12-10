/* Shared by the browser (window.COUNTRIES) and the Node server (require).
   cities: [IATA city code, Arabic name]. en: country names as Google returns them. base: typical round-trip fare in OMR,
   used ONLY to draw illustrative numbers in demo mode, never shown as real. */
(function (root) {
  var COUNTRIES = [
    { code: 'GB', en: ['United Kingdom', 'UK'], ar: 'المملكة المتحدة', cities: [['LON', 'لندن']], base: 230 },
    { code: 'IE', en: ['Ireland'], ar: 'أيرلندا', cities: [['DUB', 'دبلن']], base: 260 },
    { code: 'FR', en: ['France'], ar: 'فرنسا', cities: [['PAR', 'باريس']], base: 220 },
    { code: 'DE', en: ['Germany'], ar: 'ألمانيا', cities: [['FRA', 'فرانكفورت'], ['MUC', 'ميونخ'], ['BER', 'برلين']], base: 210 },
    { code: 'NL', en: ['Netherlands', 'The Netherlands'], ar: 'هولندا', cities: [['AMS', 'أمستردام']], base: 225 },
    { code: 'BE', en: ['Belgium'], ar: 'بلجيكا', cities: [['BRU', 'بروكسل']], base: 230 },
    { code: 'LU', en: ['Luxembourg'], ar: 'لوكسمبورغ', cities: [['LUX', 'لوكسمبورغ']], base: 280 },
    { code: 'CH', en: ['Switzerland'], ar: 'سويسرا', cities: [['ZRH', 'زيورخ'], ['GVA', 'جنيف']], base: 240 },
    { code: 'AT', en: ['Austria'], ar: 'النمسا', cities: [['VIE', 'فيينا']], base: 200 },
    { code: 'IT', en: ['Italy'], ar: 'إيطاليا', cities: [['ROM', 'روما'], ['MIL', 'ميلانو']], base: 190 },
    { code: 'ES', en: ['Spain'], ar: 'إسبانيا', cities: [['MAD', 'مدريد'], ['BCN', 'برشلونة']], base: 215 },
    { code: 'PT', en: ['Portugal'], ar: 'البرتغال', cities: [['LIS', 'لشبونة']], base: 250 },
    { code: 'GR', en: ['Greece'], ar: 'اليونان', cities: [['ATH', 'أثينا']], base: 170 },
    { code: 'CY', en: ['Cyprus'], ar: 'قبرص', cities: [['LCA', 'لارنكا']], base: 150 },
    { code: 'MT', en: ['Malta'], ar: 'مالطا', cities: [['MLA', 'فاليتا']], base: 230 },
    { code: 'DK', en: ['Denmark'], ar: 'الدنمارك', cities: [['CPH', 'كوبنهاغن']], base: 240 },
    { code: 'SE', en: ['Sweden'], ar: 'السويد', cities: [['STO', 'ستوكهولم']], base: 245 },
    { code: 'NO', en: ['Norway'], ar: 'النرويج', cities: [['OSL', 'أوسلو']], base: 255 },
    { code: 'FI', en: ['Finland'], ar: 'فنلندا', cities: [['HEL', 'هلسنكي']], base: 260 },
    { code: 'IS', en: ['Iceland'], ar: 'آيسلندا', cities: [['REK', 'ريكيافيك']], base: 360 },
    { code: 'PL', en: ['Poland'], ar: 'بولندا', cities: [['WAW', 'وارسو'], ['KRK', 'كراكوف']], base: 190 },
    { code: 'CZ', en: ['Czechia', 'Czech Republic'], ar: 'التشيك', cities: [['PRG', 'براغ']], base: 200 },
    { code: 'SK', en: ['Slovakia'], ar: 'سلوفاكيا', cities: [['BTS', 'براتيسلافا']], base: 230 },
    { code: 'HU', en: ['Hungary'], ar: 'المجر', cities: [['BUD', 'بودابست']], base: 185 },
    { code: 'SI', en: ['Slovenia'], ar: 'سلوفينيا', cities: [['LJU', 'ليوبليانا']], base: 260 },
    { code: 'HR', en: ['Croatia'], ar: 'كرواتيا', cities: [['ZAG', 'زغرب'], ['DBV', 'دوبروفنيك']], base: 240 },
    { code: 'BA', en: ['Bosnia and Herzegovina', 'Bosnia & Herzegovina'], ar: 'البوسنة والهرسك', cities: [['SJJ', 'سراييفو']], base: 190 },
    { code: 'RS', en: ['Serbia'], ar: 'صربيا', cities: [['BEG', 'بلغراد']], base: 200 },
    { code: 'ME', en: ['Montenegro'], ar: 'الجبل الأسود', cities: [['TGD', 'بودغوريتسا']], base: 250 },
    { code: 'AL', en: ['Albania'], ar: 'ألبانيا', cities: [['TIA', 'تيرانا']], base: 210 },
    { code: 'MK', en: ['North Macedonia', 'Macedonia'], ar: 'مقدونيا الشمالية', cities: [['SKP', 'سكوبيه']], base: 230 },
    { code: 'XK', en: ['Kosovo'], ar: 'كوسوفو', cities: [['PRN', 'بريشتينا']], base: 210 },
    { code: 'BG', en: ['Bulgaria'], ar: 'بلغاريا', cities: [['SOF', 'صوفيا']], base: 180 },
    { code: 'RO', en: ['Romania'], ar: 'رومانيا', cities: [['BUH', 'بوخارست']], base: 185 },
    { code: 'MD', en: ['Moldova'], ar: 'مولدوفا', cities: [['RMO', 'كيشيناو']], base: 230 },
    { code: 'LT', en: ['Lithuania'], ar: 'ليتوانيا', cities: [['VNO', 'فيلنيوس']], base: 230 },
    { code: 'LV', en: ['Latvia'], ar: 'لاتفيا', cities: [['RIX', 'ريغا']], base: 240 },
    { code: 'EE', en: ['Estonia'], ar: 'إستونيا', cities: [['TLL', 'تالين']], base: 250 },
    { code: 'TR', en: ['Türkiye', 'Turkey'], ar: 'تركيا', cities: [['IST', 'إسطنبول']], base: 140 },
    { code: 'GE', en: ['Georgia'], ar: 'جورجيا', cities: [['TBS', 'تبليسي']], base: 125 }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = COUNTRIES;
  else root.COUNTRIES = COUNTRIES;
})(this);
