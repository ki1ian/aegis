terraform {
  required_version = "~> 1.17"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }

  # Where Terraform remembers what it has created. The bucket is named when the workflow starts.
  backend "s3" {
    key          = "demo.tfstate"
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = { project = "aegis-demo" }
  }
}

variable "region" {
  description = "Where the server stands, such as us-east-1. AWS assigns one to a new account."
  type        = string
}
