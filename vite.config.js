import basicSsl from '@vitejs/plugin-basic-ssl'
export default ({ mode }) => ({
  base: './',
  plugins: mode === 'quest' ? [basicSsl()] : [],
  resolve: { dedupe: ['three'] },
})
