# Checks the promises that matter most, without an AWS account: everything AWS would answer is made up.

mock_provider "aws" {
  mock_data "aws_ec2_instance_type_offerings" {
    defaults = { locations = ["us-east-1b", "us-east-1a"] }
  }
  mock_data "aws_ec2_managed_prefix_list" {
    defaults = { id = "pl-cloudfront" }
  }
}

variables {
  region = "us-east-1"
}

run "nobody_but_cloudfront_gets_in" {
  assert {
    condition = (
      aws_vpc_security_group_ingress_rule.cloudfront.prefix_list_id == "pl-cloudfront"
      && aws_vpc_security_group_ingress_rule.cloudfront.cidr_ipv4 == null
      && aws_vpc_security_group_ingress_rule.cloudfront.from_port == 80
      && aws_vpc_security_group_ingress_rule.cloudfront.to_port == 80
    )
    error_message = "The server must only be reachable for CloudFront, on port 80."
  }
}

run "visitors_can_only_read" {
  assert {
    condition = alltrue([
      for rule in concat(
        aws_cloudfront_distribution.demo.default_cache_behavior,
        aws_cloudfront_distribution.demo.ordered_cache_behavior,
      ) : rule.allowed_methods == toset(["GET", "HEAD"]) && rule.viewer_protocol_policy == "redirect-to-https"
    ])
    error_message = "CloudFront must only let GET and HEAD through, and only with https."
  }
}

run "the_server_costs_what_was_agreed" {
  assert {
    condition = (
      aws_instance.server.instance_type == "t4g.small"
      && one(aws_instance.server.credit_specification).cpu_credits == "standard"
      && one(aws_instance.server.root_block_device).volume_size == 20
    )
    error_message = "A bigger server, a bigger disk or paid extra speed would use up the credits too early."
  }
}

run "containers_cannot_use_the_rights_of_the_server" {
  assert {
    condition = (
      one(aws_instance.server.metadata_options).http_tokens == "required"
      && one(aws_instance.server.metadata_options).http_put_response_hop_limit == 1
    )
    error_message = "The metadata service must need a token and must not answer containers."
  }
}
