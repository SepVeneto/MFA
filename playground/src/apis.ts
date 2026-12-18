export async function init2fa() {
  console.log('初始化')
  await new Promise(resolve => setTimeout(resolve, 2000))

  // throw new Error('custom')
  return Promise.resolve({
    code: 0,
    msg: '',
    data: {
      secret: 'JBSWY3DPEHPK3PXP',
      qr_code_url: 'otpauth://totp/Example:user@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example&algorithm=SHA1&digits=6&period=30',
    },
  })
}

export function confirm2fa(code: string) {
  console.log('激活', code)
  return Promise.resolve({
    code: 0,
    msg: '',
    data: {
      token: 'login token',
      recoveryCodes: ['123'],
    },
  })
}

export function verify2fa(code: string) {
  console.log('验证', code)
  return Promise.resolve({
    code: 422,
    msg: '请求过于频繁',
    // data: {
    //   token: 'login token',
    // },
  })
}

export function verifyRecoveryCode(code: string) {
  console.log('恢复码', code)
  return Promise.resolve({
    code: 0,
    msg: '',
    data: {
      token: 'login token',
    },
  })
}
