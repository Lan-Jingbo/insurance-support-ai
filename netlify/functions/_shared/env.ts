export function getSecret(name: string) {
  return typeof Netlify === 'undefined' ? undefined : Netlify.env.get(name)
}

export function isProductionDeploy() {
  return typeof Netlify !== 'undefined' && Netlify.context?.deploy?.context === 'production'
}
