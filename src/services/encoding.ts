// UTF-8, UTF-16 (BE/LE), CP949 / EUC-KR 자동 판별 디코더

export function isUtf8Bytes(bytes: Uint8Array): boolean {
  let i = 0;
  const len = Math.min(bytes.length, 10000); // 앞부분 10KB 검사
  let hasMultiByte = false;

  while (i < len) {
    const byte1 = bytes[i];
    if (byte1 <= 0x7F) {
      i++;
      continue;
    }
    hasMultiByte = true;
    if ((byte1 & 0xE0) === 0xC0) {
      if (i + 1 >= len) break;
      const byte2 = bytes[i + 1];
      if ((byte2 & 0xC0) !== 0x80) return false;
      i += 2;
    } else if ((byte1 & 0xF0) === 0xE0) {
      if (i + 2 >= len) break;
      const byte2 = bytes[i + 1];
      const byte3 = bytes[i + 2];
      if ((byte2 & 0xC0) !== 0x80 || (byte3 & 0xC0) !== 0x80) return false;
      i += 3;
    } else if ((byte1 & 0xF8) === 0xF0) {
      if (i + 3 >= len) break;
      const byte2 = bytes[i + 1];
      const byte3 = bytes[i + 2];
      const byte4 = bytes[i + 3];
      if ((byte2 & 0xC0) !== 0x80 || (byte3 & 0xC0) !== 0x80 || (byte4 & 0xC0) !== 0x80) return false;
      i += 4;
    } else {
      return false;
    }
  }
  return hasMultiByte;
}

export function decodeText(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  // 1. 유니코드 바이트 순서 표식 (BOM) 검사
  if (bytes.length >= 2) {
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) {
      try {
        return new TextDecoder('utf-16be').decode(bytes.slice(2));
      } catch {}
    }
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) {
      try {
        return new TextDecoder('utf-16le').decode(bytes.slice(2));
      } catch {}
    }
  }
  if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
    try {
      return new TextDecoder('utf-8').decode(bytes.slice(3));
    } catch {}
  }

  // 2. BOM 없는 UTF-16 감지 (앞부분 바이트에 0x00 교차 출현 패턴)
  if (bytes.length >= 4) {
    let nullEven = 0;
    let nullOdd = 0;
    const sampleLen = Math.min(bytes.length, 256);
    for (let i = 0; i < sampleLen; i++) {
      if (bytes[i] === 0x00) {
        if (i % 2 === 0) nullEven++;
        else nullOdd++;
      }
    }
    if (nullEven > 15 && nullOdd < 5) {
      try {
        return new TextDecoder('utf-16be').decode(bytes);
      } catch {}
    } else if (nullOdd > 15 && nullEven < 5) {
      try {
        return new TextDecoder('utf-16le').decode(bytes);
      } catch {}
    }
  }

  // 3. UTF-8 검사
  if (isUtf8Bytes(bytes)) {
    try {
      const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
      return utf8Decoder.decode(bytes);
    } catch {
      // UTF-8 디코딩 실패 시 euc-kr로 폴백
    }
  }

  // 4. 한국어 인코딩 디코딩 (euc-kr / cp949)
  try {
    const eucKrDecoder = new TextDecoder('euc-kr');
    return eucKrDecoder.decode(bytes);
  } catch (e) {
    // 최후의 수단: 일반 utf-8
    const fallbackDecoder = new TextDecoder('utf-8');
    return fallbackDecoder.decode(bytes);
  }
}
