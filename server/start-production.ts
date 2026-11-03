// Ép môi trường production trước khi nạp server, kể cả khi bên ngoài quên đặt NODE_ENV.
process.env.NODE_ENV = 'production'
await import('./index.js')
