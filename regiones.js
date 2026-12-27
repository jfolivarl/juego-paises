'use strict';

/*
 * Continentes de cada país, para ordenar la dificultad por etapas.
 * Rusia cuenta como Europa y Turquía, Chipre y el Cáucaso como Asia.
 */
const REGIONES = {
  europa: [
    'AL', 'AD', 'AT', 'BY', 'MK', 'BE', 'BA', 'BG', 'HR', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
    'IE', 'IS', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'MD', 'MC', 'ME', 'NO', 'NL', 'PL', 'PT',
    'GB', 'CZ', 'RO', 'RU', 'SM', 'RS', 'SK', 'SI', 'ES', 'SE', 'CH', 'UA', 'VA'
  ],
  america: [
    'AR', 'BZ', 'BO', 'BR', 'CA', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'SV', 'US', 'GT', 'GY',
    'HN', 'HT', 'JM', 'MX', 'NI', 'PA', 'PY', 'PE', 'SR', 'UY', 'VE', 'BS'
  ],
  asia: [
    'AM', 'AZ', 'BD', 'BT', 'BN', 'KH', 'CN', 'GE', 'IN', 'ID', 'IR', 'IQ', 'IL', 'JP', 'JO',
    'KZ', 'KG', 'KW', 'LA', 'LB', 'MY', 'MN', 'MM', 'NP', 'KP', 'KR', 'OM', 'PK', 'PH', 'QA',
    'SA', 'SG', 'LK', 'SY', 'TJ', 'TH', 'TL', 'TM', 'AE', 'UZ', 'VN', 'YE', 'TR', 'CY', 'AF', 'BH'
  ],
  africa: [
    'DZ', 'AO', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'TD', 'CG', 'CD', 'CI', 'DJ', 'EG', 'GQ',
    'ER', 'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML',
    'MA', 'MR', 'BJ', 'MZ', 'NA', 'NE', 'NG', 'RW', 'SN', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG',
    'TN', 'UG', 'ZM', 'ZW', 'KM'
  ]
};
