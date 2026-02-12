const CONFIG = {
  SPREADSHEET_ID: '',
  SHEETS: {
    MASTERLIST: 'Masterlist',
    NETWORK_DEVICES: 'Network Devices',
    SECURITY_SURVEILLANCE: 'Security & Surveillance',
    END_USER_DEVICES: 'End User Devices',
  },
};

function getSpreadsheet_() {
  const id = (CONFIG.SPREADSHEET_ID || '').trim();
  if (id) return SpreadsheetApp.openById(id);
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getSheet_(sheetName) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    // Auto-create sheet if missing
    sheet = ss.insertSheet(sheetName);
    // Add default headers if new
    sheet.appendRow(['Asset ID', 'Name', 'Description', 'Status', 'Location', 'Assigned To']);
  }
  return sheet;
}

function getAssetSheets() {
  return {
    masterlist: getSheet_(CONFIG.SHEETS.MASTERLIST),
    networkDevices: getSheet_(CONFIG.SHEETS.NETWORK_DEVICES),
    securitySurveillance: getSheet_(CONFIG.SHEETS.SECURITY_SURVEILLANCE),
    endUserDevices: getSheet_(CONFIG.SHEETS.END_USER_DEVICES),
  };
}

function getMasterlistSheet_() {
  return getSheet_(CONFIG.SHEETS.MASTERLIST);
}

function getNetworkDevicesSheet_() {
  return getSheet_(CONFIG.SHEETS.NETWORK_DEVICES);
}

function getSecuritySurveillanceSheet_() {
  return getSheet_(CONFIG.SHEETS.SECURITY_SURVEILLANCE);
}

function getEndUserDevicesSheet_() {
  return getSheet_(CONFIG.SHEETS.END_USER_DEVICES);
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = (params.action || '').trim();

  try {
    if (!action) {
      return renderApp_();
    }

    switch (action) {
      case 'sheets':
        return jsonResponse_({
          ok: true,
          sheets: [
            { key: 'masterlist', name: CONFIG.SHEETS.MASTERLIST },
            { key: 'networkDevices', name: CONFIG.SHEETS.NETWORK_DEVICES },
            { key: 'securitySurveillance', name: CONFIG.SHEETS.SECURITY_SURVEILLANCE },
            { key: 'endUserDevices', name: CONFIG.SHEETS.END_USER_DEVICES },
          ],
        });
      case 'list': {
        const sheetKey = (params.sheet || '').trim();
        const sheet = getAllowedSheetByKey_(sheetKey);
        const records = getSheetRecords_(sheet);
        return jsonResponse_({ ok: true, sheet: sheet.getName(), records });
      }
      default:
        return jsonResponse_({ ok: false, error: `Unknown action: ${action}` });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action;
    const sheetKey = data.sheet;
    const sheet = getAllowedSheetByKey_(sheetKey);
    
    switch (action) {
      case 'add':
        return addItem_(sheet, data.item);
      case 'edit':
        return editItem_(sheet, data.row, data.item);
      case 'delete':
        return deleteItem_(sheet, data.row);
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

function addItem_(sheet, itemData) {
  const headers = getSheetHeaders_(sheet);
  const row = headers.map(h => itemData[h] || '');
  sheet.appendRow(row);
  return jsonResponse_({ ok: true, message: 'Item added successfully' });
}

function editItem_(sheet, rowIdx, itemData) {
  const headers = getSheetHeaders_(sheet);
  const row = headers.map(h => itemData[h] || '');
  // rowIdx is 1-based index from frontend
  sheet.getRange(rowIdx, 1, 1, row.length).setValues([row]);
  return jsonResponse_({ ok: true, message: 'Item updated successfully' });
}

function deleteItem_(sheet, rowIdx) {
  sheet.deleteRow(rowIdx);
  return jsonResponse_({ ok: true, message: 'Item deleted successfully' });
}

function renderApp_() {
  const title = 'IT Asset Inventory';
  return HtmlService.createHtmlOutputFromFile('index')
      .setTitle(title)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function jsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function getAllowedSheetByKey_(key) {
  switch (key) {
    case 'masterlist':
      return getMasterlistSheet_();
    case 'networkDevices':
      return getNetworkDevicesSheet_();
    case 'securitySurveillance':
      return getSecuritySurveillanceSheet_();
    case 'endUserDevices':
      return getEndUserDevicesSheet_();
    default:
      throw new Error(
        `Invalid sheet key. Use: masterlist, networkDevices, securitySurveillance, endUserDevices`
      );
  }
}

function getSheetHeaders_(sheet) {
  const values = sheet.getDataRange().getDisplayValues();
  if (!values.length) return [];
  return values[0].map((h, idx) => {
    const label = String(h || '').trim();
    return label ? label : `Column ${idx + 1}`;
  });
}

function getSheetRecords_(sheet) {
  const values = sheet.getDataRange().getDisplayValues();
  if (!values.length) return [];

  const headers = values[0].map((h, idx) => {
    const label = String(h || '').trim();
    return label ? label : `Column ${idx + 1}`;
  });

  const records = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const hasAnyValue = row.some((cell) => String(cell || '').trim() !== '');
    if (!hasAnyValue) continue;

    const obj = {};
    obj['_row'] = r + 1; // 1-based row index for editing/deleting
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] === undefined ? '' : row[c];
    }
    records.push(obj);
  }
  return records;
}
