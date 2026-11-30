// Testes automáticos da Brands (rodam no seu computador, contra o site publicado).
// Endereço testado: variável BRANDS_URL ou o padrão abaixo.
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './testes',
  timeout: 45000,
  retries: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'testes/relatorio' }]],
  use: {
    baseURL: process.env.BRANDS_URL || 'https://brands-new2.vercel.app/',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo'
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } }
  ]
});
