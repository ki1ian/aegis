output "address" {
  description = "The address of the demo, without https://"
  value       = aws_cloudfront_distribution.demo.domain_name
}

output "server" {
  description = "The server's name at AWS"
  value       = aws_instance.server.id
}

output "image" {
  description = "Where images of Aegis go, without a tag"
  value       = aws_ecr_repository.app.repository_url
}
